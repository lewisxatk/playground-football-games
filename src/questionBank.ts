import { useCallback, useEffect, useState } from "react";

export type QuizTier = "EASY" | "MEDIUM" | "HARD" | "EXTREME";
export type QuizQuestion = {
  id: string;
  tier: QuizTier;
  playerId: string;
  playerIds?: string[];
  participantIds?: string[];
  competitionType?: "PREMIER_LEAGUE" | "CHAMPIONSHIP" | "LEAGUE_ONE" | "LEAGUE_TWO" | "CHAMPIONS_LEAGUE" | "EUROPEAN_CHAMPIONSHIP" | "WORLD_CUP";
  format?: "STANDARD" | "ODD_ONE_OUT";
  region: "ENGLISH" | "INTERNATIONAL";
  category: string;
  question: string;
  answer: string;
  options: string[];
  explanation: string;
  source: string;
};
export type QuestionBank = {
  version: number;
  source: string;
  sourceRelease: string;
  sourceReleaseUrl: string;
  licence: string;
  warnings: string[];
  meta: {
    targetPerTier: number;
    distribution: Record<QuizTier, { english: number; international: number; total: number; uniquePlayers: number; uniqueQuestions: number }>;
    formatCounts: Record<QuizTier, { standard: number; oddOneOut: number }>;
    competitionCounts: Record<QuizTier, { english: number; international: number; total: number; uniqueMatches: number }>;
    competitionTypes: Record<QuizTier, { premierLeague: number; championship: number; leagueOne: number; leagueTwo: number; championsLeague: number; europeanChampionship: number; worldCup: number }>;
    competitionSources?: Record<string, unknown>;
    categoryCounts: Record<QuizTier, Record<string, number>>;
    regionalRule: string;
    note: string;
  };
  tiers: Record<QuizTier, QuizQuestion[]>;
  competitions: Record<QuizTier, QuizQuestion[]>;
};

let bankPromise: Promise<QuestionBank> | null = null;

export async function loadQuestionBank(force = false): Promise<QuestionBank> {
  if (force) bankPromise = null;
  if (!bankPromise) {
    bankPromise = fetch("/data/question-bank.json", { cache: force ? "no-store" : "force-cache" }).then(async response => {
      if (!response.ok) throw new Error("The curated question bank is unavailable (" + response.status + ").");
      const bank = await response.json() as QuestionBank;
      const tiers: QuizTier[] = ["EASY", "MEDIUM", "HARD", "EXTREME"];
      if (bank.version !== 4 || bank.source !== "OpenFootballBase-Data" ||
          !bank.meta || bank.meta.targetPerTier < 500 || !bank.tiers || !bank.competitions || !bank.meta.categoryCounts || !bank.meta.formatCounts || !bank.meta.competitionCounts ||
          tiers.some(tier => {
            const questions = bank.tiers[tier];
            const distribution = bank.meta?.distribution?.[tier];
            const playerIds = new Set((questions ?? []).flatMap(question => question.playerIds?.length ? question.playerIds : [question.playerId]));
            const anchorIds = new Set((questions ?? []).map(question => question.playerId));
            const questionIds = new Set((questions ?? []).map(question => question.id));
            const categories = bank.meta?.categoryCounts?.[tier] ?? {};
            return !Array.isArray(questions) || questions.length < 500 ||
              distribution?.total !== questions.length ||
              distribution?.english + distribution?.international !== questions.length ||
              distribution?.english !== 600 || distribution?.international !== 200 ||
              distribution?.uniquePlayers !== playerIds.size || playerIds.size < 950 ||
              distribution?.uniqueQuestions !== anchorIds.size || anchorIds.size !== questions.length ||
              bank.meta?.formatCounts?.[tier]?.oddOneOut !== 60 || bank.meta?.formatCounts?.[tier]?.standard !== 740 ||
              questionIds.size !== questions.length || Object.keys(categories).length < 4 ||
              Object.values(categories).reduce((sum, count) => sum + count, 0) !== questions.length ||
              questions.some(question => question.tier !== tier || !question.playerId ||
                !question.question || !question.answer || !question.category || !question.explanation ||
                !question.source || !Array.isArray(question.options) ||
                question.options.length !== (question.format === "ODD_ONE_OUT" ? 4 : 5) ||
                (question.format === "ODD_ONE_OUT" && (!Array.isArray(question.playerIds) || question.playerIds.length !== 4 || !question.playerIds.includes(question.playerId))) ||
                !question.options.includes(question.answer) ||
                new Set(question.options.map(option => String(option).trim().toLocaleLowerCase())).size !== question.options.length);
          })) throw new Error("Question bank integrity failure: require 800 player questions plus 300 competition questions per tier, 980 distinct player participants and 75/25 coverage.");
      const competitionValid = tiers.every(tier => {
        const questions = bank.competitions?.[tier] ?? [];
        const counts = bank.meta?.competitionCounts?.[tier];
        const types = bank.meta?.competitionTypes?.[tier];
        const matchIds = new Set(questions.map(question => question.playerId));
        const participants = new Set(questions.flatMap(question => question.participantIds?.length ? question.participantIds : [question.playerId]));
        return questions.length === 300 && matchIds.size === 300 && participants.size === 300 &&
          counts?.english === 225 && counts?.international === 75 && counts?.total === 300 && counts?.uniqueMatches === 300 &&
          types?.premierLeague === 125 && types?.championship === 50 && types?.leagueOne === 25 && types?.leagueTwo === 25 && types?.championsLeague === 25 && types?.europeanChampionship === 25 && types?.worldCup === 25 &&
          questions.every(question => question.format === "STANDARD" && question.options?.length === 5 &&
            new Set(question.options.map(option => String(option).trim().toLocaleLowerCase())).size === 5 &&
            question.options.includes(question.answer) && question.category &&
            ["PREMIER_LEAGUE", "CHAMPIONSHIP", "LEAGUE_ONE", "LEAGUE_TWO", "CHAMPIONS_LEAGUE", "EUROPEAN_CHAMPIONSHIP", "WORLD_CUP"].includes(question.competitionType ?? "") &&
            question.source?.includes("CC0 1.0") && question.explanation && question.participantIds?.length === 1);
      });
      const allCompetitionIds = tiers.flatMap(tier => (bank.competitions?.[tier] ?? []).map(question => question.playerId));
      if (!competitionValid || new Set(allCompetitionIds).size !== 1200) {
        throw new Error("Competition bank integrity failure: require 300 unique match questions per tier, 75/25 English/World Cup coverage and 1,200 non-repeating matches.");
      }
      if (!bank.competitions || tiers.some(tier => {
        const matches = bank.competitions?.[tier];
        const ids = new Set((matches ?? []).map(question => question.playerId));
        return !Array.isArray(matches) || matches.length !== 300 || ids.size !== 300 ||
          matches.some(question => question.format !== "STANDARD" || !question.question || !question.answer ||
            !question.options || question.options.length !== 5 || !question.options.includes(question.answer) ||
            !question.source || !question.explanation || !question.competitionType);
      })) throw new Error("Competition question bank integrity failure: require 300 unique sourced match questions per tier.");
      return bank;
    }).catch(error => { bankPromise = null; throw error; });
  }
  return bankPromise;
}

export function useQuestionBank() {
  const [bank, setBank] = useState<QuestionBank | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setLoading(true);
    setError("");
    loadQuestionBank(attempt > 0).then(value => {
      if (live) setBank(value);
    }).catch(problem => {
      if (live) setError(problem instanceof Error ? problem.message : "Question bank unavailable.");
    }).finally(() => {
      if (live) setLoading(false);
    });
    return () => { live = false; };
  }, [attempt]);
  const retry = useCallback(() => setAttempt(value => value + 1), []);
  return { bank, loading, error, retry };
}

function shuffle<T>(items: T[], seed: number): T[] {
  const result = [...items];
  let state = seed >>> 0;
  for (let index = result.length - 1; index > 0; index--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const at = state % (index + 1);
    [result[index], result[at]] = [result[at], result[index]];
  }
  return result;
}

/** Select a round from the pre-generated tier, keeping player identities unique within the round. */
export function makeQuestionRound(bank: QuestionBank, tier: QuizTier, seed: number, count = 15): QuizQuestion[] {
  const questions = [...(bank.tiers[tier] ?? []), ...(bank.competitions?.[tier] ?? [])];
  const englishCount = Math.round(count * 0.75);
  const internationalCount = count - englishCount;
  const selectedIds = new Set<string>();
  const chooseRegion = (region: QuizQuestion["region"], needed: number, salt: number) => {
    const result: QuizQuestion[] = [];
    for (const question of shuffle(questions.filter(item => item.region === region), seed + salt)) {
      const participants = question.participantIds?.length ? question.participantIds : question.playerIds?.length ? question.playerIds : [question.playerId];
      if (participants.some(id => selectedIds.has(id))) continue;
      participants.forEach(id => selectedIds.add(id));
      result.push(question);
      if (result.length === needed) break;
    }
    return result;
  };
  const english = chooseRegion("ENGLISH", englishCount, 101);
  const international = chooseRegion("INTERNATIONAL", internationalCount, 211);
  if (english.length !== englishCount || international.length !== internationalCount) {
    throw new Error("Not enough distinct players to create the requested 75/25 quiz round.");
  }
  return shuffle([...english, ...international], seed + 307);
}
