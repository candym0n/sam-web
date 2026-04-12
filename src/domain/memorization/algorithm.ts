import { MemorizationProcess, MemorizationProcessStep, MemorizationEvent } from "../../types/process";

// TODO: Make into settings
export const DEFAULT_UNITS_PER_TEST = 3;
const REVIEW_THRESHOLD = 6; // Number of units ahead of base unit before we require a review
const UNIT_SETBACK_ON_REVIEW = 2;

export const updateMemorizationProcess = (process: MemorizationProcess, event: MemorizationEvent): MemorizationProcess => {
    switch (process.currentState) {
        case MemorizationProcessStep.Teleprompt:
            return applyTelepromptResult(process, event.locationIncorrect === null);
        case MemorizationProcessStep.Test:
            return applyTestResult(process, event.locationIncorrect === null);
        case MemorizationProcessStep.Review:
            return applyReviewResult(process, event.locationIncorrect);
        default:
            throw new Error(`Unknown memorization event type: ${(event as any).type}`);
    }
}

const applyTelepromptResult = (process: MemorizationProcess, telepromptPassed: boolean): MemorizationProcess => {
    let updatedProcess : MemorizationProcess = { ...process };

    if (telepromptPassed) { // Yay! Reset everything and get ready to test!
        updatedProcess.baseUnit = 0;
        updatedProcess.lastCompletedUnit = 0;
        updatedProcess.secondChanceUsed = false;
        updatedProcess.additionalUnitsPerTest = DEFAULT_UNITS_PER_TEST;
        updatedProcess.currentState = MemorizationProcessStep.Test;
    } else { // OOF, try again.
        updatedProcess.currentState = MemorizationProcessStep.Teleprompt;
    }

    return updatedProcess;
}

const applyReviewResult = (process: MemorizationProcess, locationIncorrect: number | null): MemorizationProcess => {
    let updatedProcess : MemorizationProcess = { ...process };

    if (locationIncorrect === null) { // All good!
        if (updatedProcess.lastCompletedUnit >= updatedProcess.numberOfUnits) { // Finally! We're done!
            updatedProcess.currentState = MemorizationProcessStep.Review;
            return updatedProcess;
        }
        
        updatedProcess.baseUnit = updatedProcess.lastCompletedUnit - UNIT_SETBACK_ON_REVIEW; // Move the base unit up to 2 before the last completed unit
        updatedProcess.lastCompletedUnit = updatedProcess.baseUnit; // Move the last completed unit back to the base unit for retesting
        updatedProcess.currentState = MemorizationProcessStep.Test;
        return updatedProcess;
    }

    // Move back to the location of the error and retest from there
    updatedProcess.baseUnit = locationIncorrect;
    updatedProcess.lastCompletedUnit = locationIncorrect;
    updatedProcess.currentState = MemorizationProcessStep.Test;

    return updatedProcess;
}

// Update the memorization state based on the result of a test
const applyTestResult = (process: MemorizationProcess, testPassed: boolean): MemorizationProcess => {
    let updatedProcess : MemorizationProcess = { ...process };

    if (testPassed) {
        updatedProcess.secondChanceUsed = false; // Reset second chance on success
        updatedProcess.lastCompletedUnit += updatedProcess.additionalUnitsPerTest; // Jump past the tested units

        // Are we done with the speech?
        if (updatedProcess.lastCompletedUnit >= updatedProcess.numberOfUnits) {
            updatedProcess.currentState = MemorizationProcessStep.Review; // Final review
            return updatedProcess;
        }

        // Are we still not ready for a review?
        if (updatedProcess.lastCompletedUnit - updatedProcess.baseUnit < REVIEW_THRESHOLD) {
            updatedProcess.currentState = MemorizationProcessStep.Test;
            return updatedProcess;
        }

        // Otherwise, we are ready for a review! So exciting!
        updatedProcess.currentState = MemorizationProcessStep.Review;
        return updatedProcess;
    }

    // Check whether we can just subtract from units per test
    if (updatedProcess.additionalUnitsPerTest > 1) {
        updatedProcess.additionalUnitsPerTest -= 1; // Reduce the number of units per test for next time
        updatedProcess.currentState = MemorizationProcessStep.Test;
        return updatedProcess;
    }

    // Check whether we're still ahead of the base unit
    if (updatedProcess.lastCompletedUnit > updatedProcess.baseUnit) {
        updatedProcess.lastCompletedUnit -= 1; // Move back one unit to review the last one
        updatedProcess.currentState = MemorizationProcessStep.Test;
        return updatedProcess;
    }

    // Are we already at the start of the speech? If so, OOF....
    if (updatedProcess.baseUnit <= 0) {
        updatedProcess.currentState = MemorizationProcessStep.Review; // Just go to review and hope for the best
        return updatedProcess;
    }

    // Otherwise, we need to move the base unit back to make it easier next time
    updatedProcess.baseUnit -= 1;
    updatedProcess.lastCompletedUnit = updatedProcess.baseUnit;
    updatedProcess.currentState = MemorizationProcessStep.Test;
    return updatedProcess;
}
