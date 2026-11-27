import { AchievementDefinition, PlayerStatistics } from './types';

export function createInitialStatistics(): PlayerStatistics {
  return {
    zombieKills: 0,
    bossesDefeated: 0,
    survivalDays: 1,
    survivalSeconds: 0,
    resourcesCollected: 0,
    itemsCrafted: 0,
    buildingsConstructed: 0,
    baseUpgrades: 0,
    chunksExplored: 1,
    npcsRescued: 0,
    tradesCompleted: 0,
    eventsResolved: 0,
    vehiclesRepaired: 0,
    deaths: 0,
    revivesPerformed: 0,
  };
}

export function createInitialAchievements(): AchievementDefinition[] {
  return [
    {
      id: 'ach_first_blood',
      title: 'First Blood',
      description: 'Defeat 5 zombies.',
      category: 'Combat',
      statKey: 'zombieKills',
      targetValue: 5,
      rewardCurrency: 30,
      rewardItemCode: 'perban_steril',
      rewardItemQty: 2,
      rewardSkill: 'Melee',
      rewardSkillXp: 0.5,
      unlocked: false,
    },
    {
      id: 'ach_slayer',
      title: 'Sector Cleaner',
      description: 'Defeat 25 zombies.',
      category: 'Combat',
      statKey: 'zombieKills',
      targetValue: 25,
      rewardCurrency: 85,
      rewardItemCode: 'amunisi_9mm',
      rewardItemQty: 20,
      rewardSkill: 'Firearms',
      rewardSkillXp: 1.0,
      unlocked: false,
    },
    {
      id: 'ach_boss_hunter',
      title: 'Colossus Slayer',
      description: 'Defeat a Boss Zombie.',
      category: 'Combat',
      statKey: 'bossesDefeated',
      targetValue: 1,
      rewardCurrency: 200,
      rewardItemCode: 'inti_baja',
      rewardItemQty: 2,
      rewardSkill: 'Strength',
      rewardSkillXp: 1.5,
      unlocked: false,
    },
    {
      id: 'ach_survive_3',
      title: 'Three Days Standing',
      description: 'Survive until Day 3.',
      category: 'Survival',
      statKey: 'survivalDays',
      targetValue: 3,
      rewardCurrency: 50,
      rewardItemCode: 'sarden_kaleng',
      rewardItemQty: 2,
      rewardSkill: 'Survival',
      rewardSkillXp: 0.8,
      unlocked: false,
    },
    {
      id: 'ach_survive_7',
      title: 'Week of Resilience',
      description: 'Survive until Day 7.',
      category: 'Survival',
      statKey: 'survivalDays',
      targetValue: 7,
      rewardCurrency: 140,
      rewardItemCode: 'obat_antibiotik',
      rewardItemQty: 2,
      rewardSkill: 'Fitness',
      rewardSkillXp: 1.2,
      unlocked: false,
    },
    {
      id: 'ach_gatherer',
      title: 'Scavenger',
      description: 'Collect 20 resources.',
      category: 'Resources',
      statKey: 'resourcesCollected',
      targetValue: 20,
      rewardCurrency: 40,
      rewardItemCode: 'kayu_papan',
      rewardItemQty: 5,
      rewardSkill: 'Survival',
      rewardSkillXp: 0.6,
      unlocked: false,
    },
    {
      id: 'ach_hoarder',
      title: 'Quartermaster',
      description: 'Collect 80 resources.',
      category: 'Resources',
      statKey: 'resourcesCollected',
      targetValue: 80,
      rewardCurrency: 110,
      rewardItemCode: 'besi_logam',
      rewardItemQty: 4,
      unlocked: false,
    },
    {
      id: 'ach_builder',
      title: 'Fortifier',
      description: 'Construct 3 defense structures.',
      category: 'Base',
      statKey: 'buildingsConstructed',
      targetValue: 3,
      rewardCurrency: 55,
      rewardItemCode: 'barikade_kit',
      rewardItemQty: 1,
      rewardSkill: 'Carpentry',
      rewardSkillXp: 0.8,
      unlocked: false,
    },
    {
      id: 'ach_base_upgrade',
      title: 'Citadel Architect',
      description: 'Complete 3 base or room upgrades.',
      category: 'Base',
      statKey: 'baseUpgrades',
      targetValue: 3,
      rewardCurrency: 90,
      rewardItemCode: 'batu_bata',
      rewardItemQty: 6,
      rewardSkill: 'Carpentry',
      rewardSkillXp: 1.0,
      unlocked: false,
    },
    {
      id: 'ach_crafter',
      title: 'Field Artisan',
      description: 'Craft 3 items.',
      category: 'Resources',
      statKey: 'itemsCrafted',
      targetValue: 3,
      rewardCurrency: 45,
      rewardItemCode: 'komponen_elektronik',
      rewardItemQty: 2,
      rewardSkill: 'Mechanics',
      rewardSkillXp: 0.6,
      unlocked: false,
    },
    {
      id: 'ach_explorer',
      title: 'Pathfinder',
      description: 'Explore 5 world sectors.',
      category: 'Exploration',
      statKey: 'chunksExplored',
      targetValue: 5,
      rewardCurrency: 60,
      rewardItemCode: 'jeriken_bensin',
      rewardItemQty: 1,
      rewardSkill: 'Survival',
      rewardSkillXp: 0.8,
      unlocked: false,
    },
    {
      id: 'ach_event_responder',
      title: 'Crisis Responder',
      description: 'Resolve 2 Random World Events.',
      category: 'Exploration',
      statKey: 'eventsResolved',
      targetValue: 2,
      rewardCurrency: 95,
      rewardItemCode: 'baterai_aa',
      rewardItemQty: 3,
      unlocked: false,
    },
    {
      id: 'ach_rescuer',
      title: 'Beacon of Hope',
      description: 'Rescue 2 stranded survivors.',
      category: 'Social',
      statKey: 'npcsRescued',
      targetValue: 2,
      rewardCurrency: 85,
      rewardItemCode: 'nasi_goreng_darurat',
      rewardItemQty: 2,
      unlocked: false,
    },
    {
      id: 'ach_merchant',
      title: 'Market Broker',
      description: 'Complete 3 trades with survivors.',
      category: 'Social',
      statKey: 'tradesCompleted',
      targetValue: 3,
      rewardCurrency: 65,
      rewardItemCode: 'sarden_kaleng',
      rewardItemQty: 2,
      unlocked: false,
    },
  ];
}

export function evaluateAchievements(
  stats: PlayerStatistics,
  achievements: AchievementDefinition[]
): {
  updatedAchievements: AchievementDefinition[];
  newlyUnlocked: AchievementDefinition[];
} {
  const newlyUnlocked: AchievementDefinition[] = [];
  const now = Date.now();

  const updatedAchievements = achievements.map((ach) => {
    if (ach.unlocked) return ach;
    const currentVal = stats[ach.statKey] ?? 0;
    if (currentVal >= ach.targetValue) {
      const unlockedAch: AchievementDefinition = {
        ...ach,
        unlocked: true,
        unlockedAt: now,
        claimed: true,
      };
      newlyUnlocked.push(unlockedAch);
      return unlockedAch;
    }
    return ach;
  });

  return { updatedAchievements, newlyUnlocked };
}
