import { describe, expect, it } from 'vitest';
import {
  PALETTE_ORDER,
  TIERS,
  applyPaletteSwitch,
  awardActionXp,
  computeLevelAndSublevel,
  createInitialProgressionState,
  getActiveTierIndex,
  getUnlockedTierIndex,
  isXpProgressionLocked,
  resolveCosmeticSlots,
  toggleAchievementCosmeticState,
  type ProgressionState,
} from '@/lib/gamification/progression-engine';

describe('gamification progression engine', () => {
  it('computes standard 6-Tier thresholds and Prestige Stars above 3000 XP', () => {
    expect(TIERS.map((t) => t.xp)).toEqual([0, 100, 300, 700, 1500, 3000]);
    expect(getUnlockedTierIndex(0)).toBe(0);
    expect(getUnlockedTierIndex(99)).toBe(0);
    expect(getUnlockedTierIndex(100)).toBe(1);
    expect(getUnlockedTierIndex(300)).toBe(2);
    expect(getUnlockedTierIndex(700)).toBe(3);
    expect(getUnlockedTierIndex(1500)).toBe(4);
    expect(getUnlockedTierIndex(3000)).toBe(5);

    const legendInfo = computeLevelAndSublevel(4250);
    expect(legendInfo.unlockedTierIndex).toBe(5);
    expect(legendInfo.prestigeStars).toBe(2);
    expect(legendInfo.xpToNextPrestige).toBe(250);
  });

  it('switches across all 6 palettes without losing XP, streak, tier lock, or cosmetics', () => {
    let state: ProgressionState = {
      ...createInitialProgressionState('solar-orange'),
      xp: 1650,
      pinnedTierIndex: 2,
      streakDays: 5,
      bestStreak: 7,
      guildSupporter: true,
      disabledAchievements: ['firstRepo' as const],
      metrics: {
        reposAnalyzed: 4,
        postsCopied: 3,
        anglesExplored: 3,
        imagesUsed: 2,
      },
    };

    for (const pid of PALETTE_ORDER) {
      state = applyPaletteSwitch(state, pid);
      expect(state.palette).toBe(pid);
      expect(state.xp).toBe(1650);
      expect(state.pinnedTierIndex).toBe(2);
      expect(state.streakDays).toBe(5);
      expect(state.bestStreak).toBe(7);
      expect(state.guildSupporter).toBe(true);
      expect(state.disabledAchievements).toEqual(['firstRepo']);
      expect(state.metrics.postsCopied).toBe(3);
    }
  });

  it('locks XP progression when pinned to an earlier tier without consuming discovery bonuses', () => {
    const pinnedState = {
      ...createInitialProgressionState('solar-orange'),
      xp: 350, // Tier 2 Gold unlocked
      pinnedTierIndex: 1, // Visual pinned to Tier 1 Silver
    };

    expect(isXpProgressionLocked(pinnedState.xp, pinnedState.pinnedTierIndex)).toBe(true);
    expect(getActiveTierIndex(pinnedState.xp, pinnedState.pinnedTierIndex)).toBe(1);

    const lockedResult = awardActionXp(
      pinnedState,
      'analyze_repo',
      { repoUrl: 'https://github.com/camis/new-repo' },
      '2026-12-14'
    );
    expect(lockedResult.locked).toBe(true);
    expect(lockedResult.gainedXp).toBe(0);
    expect(lockedResult.state.xp).toBe(350);
    expect(lockedResult.state.discoveredRepos).toEqual([]);

    // Unpinning resumes XP and grants full new-repo discovery bonus
    const resumedState = { ...lockedResult.state, pinnedTierIndex: null };
    expect(isXpProgressionLocked(resumedState.xp, resumedState.pinnedTierIndex)).toBe(false);

    const unlockedResult = awardActionXp(
      resumedState,
      'analyze_repo',
      { repoUrl: 'https://github.com/camis/new-repo' },
      '2026-12-14'
    );
    expect(unlockedResult.locked).toBe(false);
    expect(unlockedResult.gainedXp).toBe(55);
    expect(unlockedResult.state.xp).toBe(405);
  });

  it('auto-equips highest rank per cosmetic slot and supports individual toggle', () => {
    let state = {
      ...createInitialProgressionState('solar-orange'),
      xp: 350, // unlocks devlogArchitect (title rank 2) and goldenVoice (celebration rank 1)
      metrics: {
        reposAnalyzed: 1, // unlocks firstRepo (title rank 1)
        postsCopied: 2, // unlocks postCrafter (crest rank 1) & consistentCreator (aura rank 1)
        anglesExplored: 3, // unlocks multiAngleMaster (crest rank 2)
        imagesUsed: 1,
      },
    };

    let slots = resolveCosmeticSlots(state);
    expect(slots.title?.id).toBe('devlogArchitect');
    expect(slots.aura?.id).toBe('consistentCreator');
    expect(slots.crest?.id).toBe('multiAngleMaster');
    expect(slots.celebration?.id).toBe('goldenVoice');

    // Toggle off rank 2 title -> falls back to rank 1 title
    state = toggleAchievementCosmeticState(state, 'devlogArchitect');
    slots = resolveCosmeticSlots(state);
    expect(slots.title?.id).toBe('firstRepo');

    // Toggle off rank 1 title -> slot title is null
    state = toggleAchievementCosmeticState(state, 'firstRepo');
    slots = resolveCosmeticSlots(state);
    expect(slots.title).toBeNull();

    // Toggle rank 2 back on -> re-equips
    state = toggleAchievementCosmeticState(state, 'devlogArchitect');
    slots = resolveCosmeticSlots(state);
    expect(slots.title?.id).toBe('devlogArchitect');
  });
});
