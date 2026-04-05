'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PronunciationResult } from '@/types/azure';
import * as SpeechSDK from 'microsoft-cognitiveservices-speech-sdk';

type UseRecorderOptions = {
    referenceText: string;
    language?: string;
};

export type RecorderStopResult = {
    recognizedText: string; // What the user actually said
    jsonResults: PronunciationResult[];
};

type RecorderState = {
    isRecording: boolean;
    isInitializing: boolean;
    error: string | null;
    recognizedText: string;
    start: () => Promise<void>;
    stop: () => Promise<RecorderStopResult>;
};

export function useRecorder({
    referenceText,
    language = 'en-US',
}: UseRecorderOptions): RecorderState {
    const recognizerRef = useRef<SpeechSDK.SpeechRecognizer | null>(null);
    const audioConfigRef = useRef<SpeechSDK.AudioConfig | null>(null);
    const speechConfigRef = useRef<SpeechSDK.SpeechConfig | null>(null);

    // Hold the latest recognition data without forcing rerenders
    const resultsRef = useRef<PronunciationResult[]>([]);
    const recognizedTextRef = useRef('');

    // Promise handlers for stop() so that external functions can call resolve() and reject()
    const stopResolverRef = useRef<((value: RecorderStopResult) => void) | null>(null);
    const stopRejecterRef = useRef<((reason?: unknown) => void) | null>(null);

    // Track current lifecycle states in refs to prevent stale render values
    const isRecordingRef = useRef(false);
    const isInitializingRef = useRef(false);
    const isStoppingRef = useRef(false);

    const [isRecording, setIsRecording] = useState(false);
    const [isInitializing, setIsInitializing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [recognizedText, setRecognizedText] = useState('');

    // Prevent stale closures
    useEffect(() => {
        isRecordingRef.current = isRecording;
    }, [isRecording]);

    useEffect(() => {
        isInitializingRef.current = isInitializing;
    }, [isInitializing]);

    // Builds the value to return from this hook
    const buildStopResult = useCallback((): RecorderStopResult => {
        console.log(resultsRef.current);
        return {
            recognizedText: recognizedTextRef.current,
            jsonResults: [...resultsRef.current]
        };
    }, []);

    const clearPendingStopPromise = useCallback(() => {
        stopResolverRef.current = null;
        stopRejecterRef.current = null;
    }, []);

    // Resolve from the stop function's promise
    const resolvePendingStop = useCallback(
        (result: RecorderStopResult) => {
            const resolve = stopResolverRef.current;
            clearPendingStopPromise();

            if (resolve) {
                resolve(result);
            }
        },
        [clearPendingStopPromise]
    );

    // Reject the stop function's promise
    const rejectPendingStop = useCallback(
        (reason: unknown) => {
            const reject = stopRejecterRef.current;
            clearPendingStopPromise();

            if (reject) {
                reject(reason);
            }
        },
        [clearPendingStopPromise]
    );

    // Clean up refs
    const cleanupRecognizer = useCallback(() => {
        const recognizer = recognizerRef.current;

        if (recognizer) {
            // Remove handlers before closing to avoid any late event callbacks
            // interacting with stale teardown logic.
            recognizer.recognized = () => { };
            recognizer.recognizing = () => { };
            recognizer.canceled = () => { };
            recognizer.sessionStopped = () => { };
            recognizer.close();
        }

        recognizerRef.current = null;
        audioConfigRef.current = null;
        speechConfigRef.current = null;
        isStoppingRef.current = false;
    }, []);

    useEffect(() => {
        return () => {
            // Reject any in-flight stop promise on unmount to avoid hanging callers.
            rejectPendingStop(new Error('Recorder unmounted before stop completed'));
            cleanupRecognizer();
        };
    }, [cleanupRecognizer, rejectPendingStop]);

    const start = useCallback(async () => {
        if (isRecordingRef.current || isInitializingRef.current) {
            return;
        }

        // Reset everything
        setError(null);
        setIsInitializing(true);

        resultsRef.current = [];
        recognizedTextRef.current = '';
        clearPendingStopPromise();
        setRecognizedText('');

        try {
            // Get a token for the Speech SDK from our backend
            const tokenResponse = await fetch('/api/speech-token', {
                method: 'GET',
                cache: 'no-store',
            });

            if (!tokenResponse.ok) {
                const payload = await tokenResponse.json().catch(() => null);
                throw new Error(payload?.error || 'Failed to fetch speech token');
            }

            const { token, region } = (await tokenResponse.json()) as {
                token?: string;
                region?: string;
            };

            if (!token || !region) {
                throw new Error('Speech token response is missing token or region');
            }

            // Create an instance of the Speech SDK with our brand new token
            const speechConfig = SpeechSDK.SpeechConfig.fromAuthorizationToken(token, region);
            speechConfig.speechRecognitionLanguage = language;

            const audioConfig = SpeechSDK.AudioConfig.fromDefaultMicrophoneInput();

            const pronunciationConfig = new SpeechSDK.PronunciationAssessmentConfig(
                referenceText,
                SpeechSDK.PronunciationAssessmentGradingSystem.HundredMark,
                SpeechSDK.PronunciationAssessmentGranularity.Word,
                true
            );

            pronunciationConfig.enableProsodyAssessment = false; // TODO: Maybe in the future care about individual syllables?

            const recognizer = new SpeechSDK.SpeechRecognizer(speechConfig, audioConfig);
            pronunciationConfig.applyTo(recognizer);

            // Called when a phrase (utterance + enough silence) is recognized
            recognizer.recognized = (_sender, event) => {
                if (!event.result) return;
                if (event.result.reason !== SpeechSDK.ResultReason.RecognizedSpeech) return;

                // Get the recognition result
                const jsonText = event.result.properties.getProperty(
                    SpeechSDK.PropertyId.SpeechServiceResponse_JsonResult
                );

                if (!jsonText) return;

                try {
                    // Add it to our result
                    const json = JSON.parse(jsonText) as PronunciationResult;
                    resultsRef.current.push(json);

                    // Make sure
                    if (json.DisplayText && json.DisplayText !== '.') {
                        recognizedTextRef.current = `${recognizedTextRef.current} ${json.DisplayText}`.trim();
                        setRecognizedText(recognizedTextRef.current);
                    }
                } catch {
                    // Ignore malformed JSON from the SDK for individual chunks so a single
                    // bad payload does not break the entire recording session
                }
            };

            // Called when something unexpected happened that ended the session (e.g. error)
            recognizer.canceled = (_sender, event) => {
                const message =
                    event.reason === SpeechSDK.CancellationReason.Error
                        ? event.errorDetails || 'Speech recognition canceled with an SDK error'
                        : 'Speech recognition canceled';

                setError(message);
                setIsRecording(false);
                setIsInitializing(false);
                isRecordingRef.current = false;
                isInitializingRef.current = false;

                rejectPendingStop(new Error(message));
                cleanupRecognizer();
            };

            // Called when the session ends smoothly, NOT the same as recognizer.canceled
            recognizer.sessionStopped = () => {
                setIsRecording(false);
                setIsInitializing(false);
                isRecordingRef.current = false;
                isInitializingRef.current = false;

                resolvePendingStop(buildStopResult());
                cleanupRecognizer();
            };

            // Initialize the refs
            recognizerRef.current = recognizer;
            audioConfigRef.current = audioConfig;
            speechConfigRef.current = speechConfig;

            // Begin the recording! So exciting :)
            await new Promise<void>((resolve, reject) => {
                recognizer.startContinuousRecognitionAsync(
                    () => resolve(),
                    (err) => {
                        reject(new Error(err));
                    }
                );
            });

            setIsRecording(true);
            setIsInitializing(false);
            isRecordingRef.current = true;
            isInitializingRef.current = false;
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Failed to start recorder';

            setError(message);
            setIsRecording(false);
            setIsInitializing(false);
            isRecordingRef.current = false;
            isInitializingRef.current = false;

            rejectPendingStop(err);
            cleanupRecognizer();

            throw err instanceof Error ? err : new Error(message);
        }
    }, [
        buildStopResult,
        cleanupRecognizer,
        clearPendingStopPromise,
        language,
        referenceText,
        rejectPendingStop,
    ]);

    const stop = useCallback(async (): Promise<RecorderStopResult> => {
        const recognizer = recognizerRef.current;

        // If nothing is active, return the latest collected result immediately.
        if (!recognizer || (!isRecordingRef.current && !isInitializingRef.current)) {
            return buildStopResult();
        }

        // Prevent duplicate stop calls from creating competing promises.
        if (isStoppingRef.current) {
            return new Promise<RecorderStopResult>((resolve, reject) => {
                stopResolverRef.current = resolve;
                stopRejecterRef.current = reject;
            });
        }

        isStoppingRef.current = true;

        return new Promise<RecorderStopResult>((resolve, reject) => {
            stopResolverRef.current = resolve;
            stopRejecterRef.current = reject;

            recognizer.stopContinuousRecognitionAsync(
                () => {
                    // Intentionally do nothing here. The SDK final result is settled in
                    // sessionStopped, which fires after recognition has actually ended.
                },
                (err) => {
                    setError(err);
                    setIsRecording(false);
                    setIsInitializing(false);
                    isRecordingRef.current = false;
                    isInitializingRef.current = false;

                    isStoppingRef.current = false;
                    cleanupRecognizer();
                    rejectPendingStop(new Error(err));
                }
            );
        });
    }, [buildStopResult, cleanupRecognizer, rejectPendingStop]);

    return {
        isRecording,
        isInitializing,
        error,
        recognizedText,
        start,
        stop,
    };
}
