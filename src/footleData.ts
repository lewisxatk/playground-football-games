export type FootleAnswer = {
  id: string;
  word: string;
  name: string;
  nationality: string;
  position: string;
  league: string;
  clubs: string[];
  firstYear: number | null;
  lastYear: number | null;
  englishLeague: boolean;
};
export type FootleDictionary = {
  format: "playground-footle-dictionary";
  version: 1;
  source: string;
  sourceRelease: string;
  sourceAssetSha256: string;
  warnings: string[];
  meta: { answerCount: number; uniqueAcceptedGuesses: number; englishAnswers: number; internationalAnswers: number; englishShare: number };
  answers: FootleAnswer[];
  acceptedWords: string[];
};
let dictionaryPromise: Promise<FootleDictionary> | null = null;
export async function loadFootleDictionary(force = false): Promise<FootleDictionary> {
  if (force) dictionaryPromise = null;
  if (!dictionaryPromise) {
    dictionaryPromise = fetch("/data/footle-dictionary.json", { cache: force ? "no-cache" : "force-cache" })
      .then(async response => {
        if (!response.ok) throw new Error("The verified Footle surname deck is unavailable (" + response.status + ").");
        const data = await response.json() as FootleDictionary;
        if (data.format !== "playground-footle-dictionary" || data.version !== 1 ||
            !Array.isArray(data.answers) || data.answers.length < 500 ||
            !Array.isArray(data.acceptedWords) || !data.sourceRelease) {
          throw new Error("The Footle dictionary is incomplete or uses an unsupported version.");
        }
        return data;
      })
      .catch(error => { dictionaryPromise = null; throw error; });
  }
  return dictionaryPromise;
}
