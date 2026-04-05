import { SpeechID } from "./speech";

export enum MemorizationProcessStep {
    Teleprompt, // Reading the speech from the screen
    Test,       // Recalling and being tested on just a few units
    Review,     // Testing every unit up to lastCompletedUnit
    Done,       // YAY! You memorized the whole speech! Time to show off your skills and share it with the world!
}

export interface MemorizationEvent {
    locationIncorrect: number | null;
}

export interface MemorizationProcess {
    speechId: SpeechID;

    additionalUnitsPerTest: number; // How many additional units to add after each test
    lastCompletedUnit: number; // The unit before the next one you intend to read / memorize / be tested on
    baseUnit: number; // The first unit you should be tested on during the next test

    currentState: MemorizationProcessStep;

    secondChanceUsed: boolean; // If the user fails a test, they can use a second chance to review the tested units and try again. This flag tracks whether they've used that already.

    numberOfUnits: number; // Cached number of units in the speech for easy access
}
