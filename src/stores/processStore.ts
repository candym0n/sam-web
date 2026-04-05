import { create } from 'zustand';
import { MemorizationProcess, MemorizationEvent } from '../types/process';
import { DEFAULT_UNITS_PER_TEST } from '../domain/memorization/algorithm';
import { updateMemorizationProcess } from '../domain/memorization/algorithm';
import { MemorizationProcessStep } from '../types/process';
import { useSpeechStore } from './speechStore';
import { SpeechID } from '../types/speech';

type State = {
    type: "MEMORIZATION" | "EVALUATE";
    process: MemorizationProcess;
};

type Action = {
    startMemorizationProcess: (speechId: SpeechID) => void;
    updateMemorizationProcess: (event: MemorizationEvent) => void;
}

type ProcessState = State & Action;

export const useProcessStore = create<ProcessState>((set, get) => ({
    type: "MEMORIZATION",
    process: {
        speechId: null,
        numberOfUnits: 0,
        currentState: MemorizationProcessStep.Teleprompt,
        baseUnit: 0,
        lastCompletedUnit: 0,
        additionalUnitsPerTest: DEFAULT_UNITS_PER_TEST,
        secondChanceUsed: false,
    },
    startMemorizationProcess: (speechId: SpeechID) => {
        set(state => {
            const numberOfUnits = useSpeechStore.getState().getNumberOfUnits(speechId);
            return {
                ...state,
                process: {
                    ...state.process,
                    speechId,
                    numberOfUnits,
                    currentState: MemorizationProcessStep.Teleprompt,
                    baseUnit: 0,
                    lastCompletedUnit: 0,
                    additionalUnitsPerTest: DEFAULT_UNITS_PER_TEST,
                    secondChanceUsed: false,
                }
            }
        });
    },
    updateMemorizationProcess: (event: MemorizationEvent) => {
        set(state => ({
            ...state,
            process: updateMemorizationProcess(state.process, event),
        }));
    }
}));
