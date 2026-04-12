import { create } from 'zustand';
import { createJSONStorage, persist, PersistOptions } from 'zustand/middleware';
import { Speech, SpeechID } from '../types/speech';
import { MemorizationProcess } from '../types/process';

type State = {
    speeches: Speech[];
}

type Action = {
    addSpeech: (speech: Speech) => void;
    removeSpeech: (id: SpeechID) => void;
    renameSpeech: (id: SpeechID, newTitle: string) => void;
    updateSpeech: (id: SpeechID, process: MemorizationProcess) => void;
    getNumberOfUnits: (id: SpeechID) => number;
    getUnits: (id: SpeechID, start: number, end: number) => string[] | null;
    getSpeechTitle: (id: SpeechID) => string | null;
    speechExists: (id: SpeechID) => boolean;
}

type SpeechState = State & Action;

export const useSpeechStore = create<SpeechState>()(
    persist((set, get) => ({
        speeches: [],
        addSpeech: (speech: Speech) => set(state => ({
            speeches: [...state.speeches, speech],
        })),
        removeSpeech: (id: SpeechID) => set(state => ({
            speeches: state.speeches.filter(speech => speech.id !== id),
        })),
        renameSpeech: (id: SpeechID, newTitle: string) => set(state => ({
            speeches: state.speeches.map(speech =>
                speech.id === id ? { ...speech, title: newTitle } : speech
            ),
        })),
        getNumberOfUnits: (id: SpeechID) => {
            const speech = get().speeches.find(speech => speech.id === id);
            return speech ? speech.units.length : 0;
        },
        getUnits: (id: SpeechID, start: number, end: number) => {
            const speech = get().speeches.find(speech => speech.id === id);
            return speech ? speech.units.slice(start, end) : null;
        },
        updateSpeech: (id: SpeechID, process: MemorizationProcess) => set(state => ({
            speeches: state.speeches.map(speech =>
                speech.id === id ? {
                    ...speech,
                    baseUnit: process.baseUnit,
                    lastCompletedUnit: process.lastCompletedUnit,
                    additionalUnitsPerTest: process.additionalUnitsPerTest,
                    nextReviewEpoch: 0, // TODO: Add actual calculation
                } : speech
            ),
        })),
        getSpeechTitle: (id: SpeechID) => {
            const speech = get().speeches.find(speech => speech.id === id);
            return speech ? speech.title : null;
        },
        speechExists: (id: SpeechID) => {
            const speech = get().speeches.find(speech => speech.id === id);
            return speech !== null;
        }
    }), {
        name: 'speech-storage',
        storage: createJSONStorage(() => localStorage),
    } as PersistOptions<SpeechState>),
);
