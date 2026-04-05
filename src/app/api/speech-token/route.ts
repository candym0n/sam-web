import { NextResponse } from 'next/server';

export async function GET() {
    const key = process.env.AZURE_SPEECH_KEY;
    const region = process.env.AZURE_SPEECH_REGION;

    if (!key || !region) {
        return NextResponse.json(
            { error: 'Missing AZURE_SPEECH_KEY or AZURE_SPEECH_REGION' },
            { status: 500 }
        );
    }

    const response = await fetch(
        `https://${region}.api.cognitive.microsoft.com/sts/v1.0/issueToken`,
        {
            method: 'POST',
            headers: {
                'Ocp-Apim-Subscription-Key': key,
                'Content-Type': 'application/x-www-form-urlencoded',
                'Content-Length': '0',
            },
            cache: 'no-store',
        }
    );

    if (!response.ok) {
        const text = await response.text();
        return NextResponse.json(
            { error: `Failed to get speech token: ${text}` },
            { status: 500 }
        );
    }

    const token = await response.text();

    return NextResponse.json({
        token,
        region,
    });
}
