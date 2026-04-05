/**
 * These are pulled from
 * https://learn.microsoft.com/en-us/azure/ai-services/speech-service/how-to-pronunciation-assessment?pivots=programming-language-javascript
 */

export type PronunciationErrorType =
    | 'None'
    | 'Omission'
    | 'Insertion'
    | 'Mispronunciation'
    | 'UnexpectedBreak'
    | 'MissingBreak'
    | 'Monotone';

export interface PronunciationAssessmentScores {
    AccuracyScore: number;
    FluencyScore: number;
    CompletenessScore: number;
    ProsodyScore: number;
    PronScore: number;
}

export interface PronunciationWord {
    Word: string;
    PronunciationAssessment: {
        AccuracyScore: number;
        ErrorType: PronunciationErrorType;
    };
    Offset: number;
    Duration: number;
}

export interface PronunciationHypothesis {
    Confidence: number;
    Lexical: string;
    ITN: string;
    MaskedITN: string;
    Display: string;
    PronunciationAssessment: PronunciationAssessmentScores;
    Words: PronunciationWord[];
}

export interface PronunciationResult {
    Id: string;
    RecognitionStatus: number;
    Offset: number;
    Duration: number;
    DisplayText: string;
    NBest: PronunciationHypothesis[];
}
