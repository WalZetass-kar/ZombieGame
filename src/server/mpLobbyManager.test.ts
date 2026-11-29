import test from 'node:test';
import assert from 'node:assert/strict';
import { MpLobbyManager } from './mpLobbyManager';

test('Party creation, Host role, Invite lifecycle (single-use, TTL, decline, self/offline/full/in-match guards)', () => {
  const mgr = new MpLobbyManager();
  let now = 1_000_000;

  mgr.registerPlayer({ playerId: 'p1', username: 'RakaHost', level: 5, now });
  mgr.registerPlayer({ playerId: 'p2', username: 'SintaMember', level: 4, now });
  mgr.registerPlayer({ playerId: 'p3', username: 'BimaThird', level: 3, now });
  mgr.registerPlayer({ playerId: 'p4', username: 'OfflineUser', level: 2, now });
  mgr.handleDisconnect('p4', now);

  // 1. Entering Multiplayer puts Host into lobby with 1/4 slot (not into match)
  const enter1 = mgr.enterOrCreateLobby('p1', now);
  assert.equal(enter1.ok, true);
  assert.equal(enter1.party?.status, 'lobby');
  assert.equal(enter1.party?.hostId, 'p1');
  assert.equal(enter1.party?.members.length, 1);

  // 2. Reject self-invite and offline invite
  const selfInv = mgr.sendInvite('p1', 'p1', now);
  assert.equal(selfInv.ok, false);
  assert.equal(selfInv.code, 'SELF_INVITE');

  const offInv = mgr.sendInvite('p1', 'p4', now);
  assert.equal(offInv.ok, false);
  assert.equal(offInv.code, 'TARGET_OFFLINE');

  // 3. Valid invite -> pending -> decline -> single-use rejects reuse
  const inv1 = mgr.sendInvite('p1', 'p2', now, 30_000);
  assert.equal(inv1.ok, true);
  assert.equal(inv1.invitation?.status, 'pending');
  assert.equal(mgr.getPendingInvitesForPlayer('p2', now).length, 1);

  const decl = mgr.respondInvite('p2', inv1.invitation!.id, 'decline', now + 500);
  assert.equal(decl.ok, true);
  assert.equal(decl.invitation?.status, 'declined');

  const reuseDecl = mgr.respondInvite('p2', inv1.invitation!.id, 'accept', now + 600);
  assert.equal(reuseDecl.ok, false);
  assert.equal(reuseDecl.code, 'INVITE_ALREADY_USED');

  // 4. Expired invite rejects accept
  now += 2_000;
  const inv2 = mgr.sendInvite('p1', 'p2', now, 10_000);
  assert.equal(inv2.ok, true);
  const expiredResp = mgr.respondInvite('p2', inv2.invitation!.id, 'accept', now + 15_000);
  assert.equal(expiredResp.ok, false);
  assert.equal(expiredResp.code, 'INVITE_EXPIRED');

  // 5. Fresh invite accept joins lobby side-by-side & enforces single-use
  now += 20_000;
  const inv3 = mgr.sendInvite('p1', 'p2', now, 60_000);
  assert.equal(inv3.ok, true);
  const acc = mgr.respondInvite('p2', inv3.invitation!.id, 'accept', now + 500);
  assert.equal(acc.ok, true);
  assert.equal(acc.party?.members.length, 2);
  assert.equal(acc.party?.members[1].playerId, 'p2');
  assert.equal(acc.party?.members[1].role, 'member');
  assert.equal(acc.party?.members[1].isReady, false);

  const reuseAcc = mgr.respondInvite('p2', inv3.invitation!.id, 'accept', now + 700);
  assert.equal(reuseAcc.ok, false);
  assert.equal(reuseAcc.code, 'INVITE_ALREADY_USED');

  // 6. Full lobby check when switched to Duo Survival (max 2)
  mgr.setReady('p2', true, now + 800);
  const switchDuo = mgr.selectMode('p1', 'duo_survival', now + 900);
  assert.equal(switchDuo.ok, true);
  assert.equal(switchDuo.party?.maxPlayers, 2);
  // Auto-reset Ready when Host switches mode!
  assert.equal(switchDuo.party?.members[1].isReady, false);

  const fullInv = mgr.sendInvite('p1', 'p3', now + 1000);
  assert.equal(fullInv.ok, false);
  assert.equal(fullInv.code, 'LOBBY_FULL');

  const fullJoin = mgr.joinFriendLobby('p3', 'p1', now + 1000);
  assert.equal(fullJoin.ok, false);
  assert.equal(fullJoin.code, 'LOBBY_FULL');
});

test('Mode/Map auto-reset Ready, Host-only authorization, Kick, Join Friend, Start Match atomic transition & Host Migration', () => {
  const mgr = new MpLobbyManager();
  let now = 2_000_000;

  mgr.registerPlayer({ playerId: 'hostA', username: 'HostAlpha', now });
  mgr.registerPlayer({ playerId: 'memB', username: 'MemberBeta', now });
  mgr.registerPlayer({ playerId: 'memC', username: 'MemberGamma', now });
  mgr.enterOrCreateLobby('hostA', now);
  mgr.addFriend('hostA', 'memB');
  mgr.addFriend('hostA', 'memC');

  // MemB joins HostAlpha directly via Join Friend (real-time Friends list check)
  const friendsB = mgr.getFriendsList('memB');
  assert.equal(friendsB.online.find((f) => f.playerId === 'hostA')?.canJoin, true);

  const jRes = mgr.joinFriendLobby('memB', 'hostA', now + 100);
  assert.equal(jRes.ok, true);
  assert.equal(jRes.party?.members.length, 2);

  // Non-host cannot select mode, select map, kick, or start match
  assert.equal(mgr.selectMode('memB', 'horde_mode', now + 200).code, 'NOT_HOST');
  assert.equal(mgr.selectMap('memB', 'dark_forest', now + 200).code, 'NOT_HOST');
  assert.equal(mgr.kickMember('memB', 'hostA', now + 200).code, 'NOT_HOST');
  assert.equal(mgr.startMatch('memB', { now: now + 200 }).code, 'NOT_HOST');

  // Member readies up -> Host changes map -> Member's Ready auto-resets!
  mgr.setReady('memB', true, now + 300);
  assert.equal(mgr.getPartyForPlayer('hostA')?.members[1].isReady, true);

  const mapRes = mgr.selectMap('hostA', 'dark_forest', now + 400);
  assert.equal(mapRes.ok, true);
  assert.equal(mapRes.party?.mapId, 'dark_forest');
  assert.equal(mapRes.party?.members[1].isReady, false);

  // Host cannot start match until all members are Ready
  const notReadyStart = mgr.startMatch('hostA', { now: now + 500 });
  assert.equal(notReadyStart.ok, false);
  assert.equal(notReadyStart.code, 'MEMBERS_NOT_READY');

  // Invite / join memC and verify Host kick works
  mgr.joinFriendLobby('memC', 'hostA', now + 550);
  assert.equal(mgr.getPartyForPlayer('hostA')?.members.length, 3);
  const kickRes = mgr.kickMember('hostA', 'memC', now + 600);
  assert.equal(kickRes.ok, true);
  assert.equal(kickRes.party?.members.length, 2);
  assert.equal(mgr.getPartyForPlayer('memC'), null);

  // Ready up memB -> test rollback on match init error (lobby stays intact for Retry!)
  mgr.setReady('memB', true, now + 700);
  const failRes = mgr.startMatch('hostA', { now: now + 800, simulateFailure: true });
  assert.equal(failRes.ok, false);
  assert.equal(failRes.retryable, true);
  assert.equal(mgr.getPartyForPlayer('hostA')?.status, 'lobby');
  assert.equal(mgr.getPartyForPlayer('hostA')?.members.length, 2);

  // Retry succeeds atomically -> MatchSession spawn coords match Dark Forest (-74, -18)
  const startOk = mgr.startMatch('hostA', { now: now + 900 });
  assert.equal(startOk.ok, true);
  assert.equal(startOk.matchSession?.mapId, 'dark_forest');
  assert.equal(startOk.matchSession?.spawnX, -74);
  assert.equal(startOk.matchSession?.spawnZ, -18);
  assert.equal(startOk.matchSession?.participants.length, 2);
  assert.equal(startOk.party?.status, 'loading');

  const spawned = mgr.confirmMatchSpawned(startOk.matchSession!.id, now + 1500);
  assert.equal(spawned.ok, true);
  assert.equal(spawned.party?.status, 'in_match');
  assert.equal(mgr.getPlayer('hostA')?.onlineStatus, 'in_match');

  // Cannot invite a player currently in_match
  mgr.registerPlayer({ playerId: 'outsider', username: 'Outsider', now: now + 1600 });
  mgr.enterOrCreateLobby('outsider', now + 1600);
  const invBusy = mgr.sendInvite('outsider', 'hostA', now + 1700);
  assert.equal(invBusy.ok, false);
  assert.equal(invBusy.code, 'TARGET_IN_MATCH');

  // Return to lobby & test automatic Host Migration when Host leaves/disconnects
  mgr.returnToLobby('hostA', now + 2000);
  const leaveHost = mgr.handleDisconnect('hostA', now + 2100);
  assert.equal(leaveHost.ok, true);
  assert.equal(leaveHost.migratedHostToId, 'memB');
  const postMigrate = mgr.getPartyForPlayer('memB');
  assert.equal(postMigrate?.hostId, 'memB');
  assert.equal(postMigrate?.members.length, 1);
  assert.equal(postMigrate?.members[0].role, 'host');

  // Last member leaves -> lobby cleanly destroyed
  const lastLeave = mgr.leaveParty('memB', now + 2200);
  assert.equal(lastLeave.ok, true);
  assert.equal(lastLeave.party, null);
  assert.equal(mgr.getPartyForPlayer('memB'), null);
});
