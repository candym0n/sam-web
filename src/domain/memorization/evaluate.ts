import { PronunciationWord, PronunciationResult } from "../../types/azure";


export function computeAzureCorrectness(
    results: PronunciationWord[]
): number {
    if (!results.length) return 0;

    let weightedSum = 0;
    let weightTotal = 0;

    for (const word of results) {
        const {
            correctness,
            weight
        } = scoreSingleWord(word);

        weightedSum += correctness * weight;
        weightTotal += weight;
    }

    if (weightTotal === 0) return 0;
    const score = weightedSum / weightTotal;

    // Clamp to [0,1]
    return Math.min(1, Math.max(0, score));
}


interface WordScore {
    correctness: number; // 0–1
    weight: number;      // relative importance
}


function scoreSingleWord(word: PronunciationWord): WordScore {
    const errorType = word.PronunciationAssessment?.ErrorType;

    // Base correctness from pronunciation accuracy when valid
    let base: number;
    switch (errorType) {
        case "Omission":
            // Completely missing, treat as 0 correctness but keep full weight
            base = 0;
            break;
        default:
            // AccuracyScore is 0–100; convert to 0–1
            base = normalizeAccuracy(word.PronunciationAssessment?.AccuracyScore);
            break;
    }

    // Apply error-type penalties
    let penalty = 0;

    if (errorType === "Insertion") {
        // Extra word that shouldn't be there
        penalty += 0.4;
    }

    if (errorType === "Mispronunciation") {
        // Already reflected in AccuracyScore, but add a bit more penalty
        penalty += 0.2;
    }

    const correctness = clamp01(base * (1 - penalty));
    const weight = computeWordWeight(word);

    return { correctness, weight };
}

function normalizeAccuracy(score: number | undefined | null): number {
    if (score == null || !isFinite(score)) return 0;
    const normalized = score / 100; // Accuracy score is 0 - 100 in docs
    return clamp01(normalized);
}

function computeWordWeight(word: PronunciationWord): number {
    const errorType = word.PronunciationAssessment?.ErrorType;

    // Give omissions a bit more weight than other words
    if (errorType === "Omission") return 1.2;

    // Duration is in 100ns units; convert to seconds
    const durationSec = (word.Duration ?? 0) / 10_000_000;
    const base = 1;

    // Short words get slightly less importance
    if (durationSec < 0.15) {
        return base * 0.85;
    }

    return base;
}

function clamp01(x: number): number {
    if (!isFinite(x)) return 0;
    if (x < 0) return 0;
    if (x > 1) return 1;
    return x;
}

export function calculateUnitScores(results: PronunciationWord[], units: string[]): number[] {
    const normalizeWords = (text: string): string[] => text.toLowerCase().match(/[a-z]+(?:'[a-z]+)*/g) ?? [];

    let nextWord = 0; // Index of the next word in results

    return units.map(unit => {
        const words = normalizeWords(unit);
        let toAssess: PronunciationWord[] = results.slice(nextWord, nextWord += words.length);
        return computeAzureCorrectness(toAssess);
    });
}
