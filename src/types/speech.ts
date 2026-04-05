export type SpeechID = string | null;

export interface Speech {
    id: SpeechID;
    
    title: string;
    units: string[];
    
    additionalUnitsPerTest: number; // How many additional units to add after each test
    lastCompletedUnit: number; // The unit before the next one you intend to read / memorize / be tested on
    baseUnit: number; // The first unit you should be tested on during the next test

    nextReviewEpoch: number; // Unix timestamp in milliseconds
}
