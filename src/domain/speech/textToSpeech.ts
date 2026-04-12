'use client';

import * as SpeechSDK from 'microsoft-cognitiveservices-speech-sdk';

export type TextToSpeechOptions = {
    text?: string;
    type?: 'ready' | 'intro' | 'tryagain' | 'youdidit' | 'bad' | 'good' | null;
    voiceName?: string;
    language?: string;
};

const prerecord = new Map<string, string>([
    ['ready', '/prerecord/ready.wav'],
    ['intro', '/prerecord/intro.wav'],
    ['tryagain', '/prerecord/tryagain.wav'],
    ['youdidit', '/prerecord/youdidit.wav'],
    ['good', '/prerecord/good.wav'],

    // All grouped under 'bad'
    ['bad-1', '/prerecord/bad-1.wav'],
    ['bad-2', '/prerecord/bad-2.wav'],
    ['bad-3', '/prerecord/bad-3.wav']
]);

const escapeXml = (value: string) =>
    value
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&apos;');

const buildSsml = (text: string, voiceName: string, language: string) =>
    `
  <speak version='1.0' xml:lang='${escapeXml(
        language
    )}' xmlns="http://www.w3.org/2001/10/synthesis">
    <voice name='${escapeXml(voiceName)}'>
      ${escapeXml(text)}
    </voice>
  </speak>
`.trim();

async function fetchPrerecord(
    type: NonNullable<TextToSpeechOptions['type']>
): Promise<ArrayBuffer> {
    if (type === 'bad') {
        type += '-' + Math.ceil(Math.random() * 3);
    }

    const url = prerecord.get(type);
    if (!url) {
        throw new Error(`Unknown prerecord type: ${type}`);
    }

    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Unable to load prerecord asset: ${type}`);
    }

    return await response.arrayBuffer();
}

async function getSpeechToken() {
    const res = await fetch('/api/speech-token', {
        method: 'GET',
        cache: 'no-store',
    });

    if (!res.ok) {
        const payload = await res.json().catch(() => null);
        throw new Error(payload?.error || 'Failed to fetch speech token');
    }

    return (await res.json()) as { token: string; region: string };
}

function playAudioToEnd(audio: HTMLAudioElement): Promise<void> {
    return new Promise<void>((resolve, reject) => {
        const cleanup = () => {
            audio.removeEventListener('ended', onEnded);
            audio.removeEventListener('error', onError);
        };

        const onEnded = () => {
            cleanup();
            resolve();
        };

        const onError = () => {
            cleanup();
            reject(new Error('Audio playback failed.'));
        };

        audio.addEventListener('ended', onEnded, { once: true });
        audio.addEventListener('error', onError, { once: true });

        audio.play().catch((err) => {
            cleanup();
            reject(err instanceof Error ? err : new Error(String(err)));
        });
    });
}

export const speakText = async ({
    text = 'There was an error!',
    voiceName = 'en-IN-ArjunNeural',
    language = 'en-US',
    type = null,
}: TextToSpeechOptions): Promise<void> => {
    if (typeof window === 'undefined') {
        throw new Error('Text-to-speech can only run in the browser.');
    }

    if (type !== null) {
        const buffer = await fetchPrerecord(type);
        const blob = new Blob([buffer], { type: 'audio/wav' });
        const url = URL.createObjectURL(blob);

        try {
            const audio = new Audio(url);
            await playAudioToEnd(audio);
        } finally {
            URL.revokeObjectURL(url);
        }
        return;
    }

    const { token, region } = await getSpeechToken();

    const speechConfig = SpeechSDK.SpeechConfig.fromAuthorizationToken(token, region);
    speechConfig.speechSynthesisLanguage = language;
    speechConfig.speechSynthesisVoiceName = voiceName;

    const player = new SpeechSDK.SpeakerAudioDestination();
    const audioConfig = SpeechSDK.AudioConfig.fromSpeakerOutput(player);
    const synthesizer = new SpeechSDK.SpeechSynthesizer(speechConfig, audioConfig);

    const ssml = buildSsml(text, voiceName, language);

    await new Promise<void>((resolve, reject) => {
        let synthesisDone = false;
        let playbackDone = false;
        let settled = false;

        const maybeResolve = () => {
            if (synthesisDone && playbackDone && !settled) {
                resolve();
            }
        };

        player.onAudioEnd = () => {
            playbackDone = true;
            maybeResolve();
        };

        synthesizer.speakSsmlAsync(
            ssml,
            (result) => {
                if (result.reason === SpeechSDK.ResultReason.SynthesizingAudioCompleted) {
                    synthesisDone = true;
                    synthesizer.close();
                    maybeResolve();
                } else {
                    synthesizer.close();
                    reject(new Error('Speech synthesis did not complete.'));
                }
            },
            (error) => {
                synthesizer.close();
                reject(new Error(typeof error === 'string' ? error : String(error)));
            }
        );
    });
};
