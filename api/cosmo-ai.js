
function connectModel(model, prompt, apiKey) {
  return new Promise((resolve, reject) => {
    const url = new URL(
      'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent'
    );

    url.searchParams.set('key', apiKey);

    const socket = new WebSocket(url);
    socket.binaryType = 'arraybuffer';

    let finished = false;
    let transcript = '';
    let text = '';
    let sent = false;

    function finish(error, answer) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);

      try {
        socket.close();
      } catch {}

      if (error) reject(error);
      else resolve(answer);
    }

    const timer = setTimeout(() => {
      finish(new Error('Model timeout'));
    }, 14000);

    socket.onopen = () => {
      socket.send(JSON.stringify({
        setup: {
          model: 'models/' + model.replace(/^models\//, ''),
          generationConfig: {
            responseModalities: ['AUDIO']
          },
          outputAudioTranscription: {},
          systemInstruction: {
            parts: [{
              text: `
You are Cosmo AI, an intelligent weather,
science and astronomy assistant.

Give concise, natural and accurate answers.
Use the supplied weather data.
Do not invent weather readings.
Keep answers safe and age appropriate.
`
            }]
          }
        }
      }));
    };

    socket.onmessage = event => {
      try {
        const raw =
          typeof event.data === 'string'
            ? event.data
            : new TextDecoder().decode(event.data);

        const message = JSON.parse(raw);

        if (message.error) {
          finish(new Error(
            message.error.message || 'Model error'
          ));
          return;
        }

        if (message.setupComplete && !sent) {
          sent = true;

          socket.send(JSON.stringify({
            realtimeInput: {
              text: prompt
            }
          }));
        }

        const content = message.serverContent;
        if (!content) return;

        if (content.outputTranscription?.text) {
          transcript += content.outputTranscription.text;
        }

        for (const part of content.modelTurn?.parts || []) {
          if (part.text && !part.thought) {
            text += part.text;
          }
        }

        if (content.turnComplete) {
          const answer = (transcript || text).trim();

          if (!answer) {
            finish(new Error('Empty model response'));
            return;
          }

          finish(null, answer);
        }

      } catch {
        finish(new Error('Invalid model response'));
      }
    };

    socket.onerror = () => {
      finish(new Error('Connection failed'));
    };

    socket.onclose = event => {
      finish(new Error(
        event.reason || 'Model disconnected'
      ));
    };
  });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  // Keep the integration out of public production.
  if (process.env.VERCEL_ENV !== 'preview') {
    return res.status(403).json({
      error: 'Private preview only'
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({
      error: 'Method not allowed'
    });
  }

  const apiKey = process.env.AI_API_KEY;
  const primary = process.env.AI_MODEL;
  const backup = process.env.AI_FALLBACK_MODEL;

  if (!apiKey || !primary || !backup) {
    return res.status(503).json({
      error: 'Missing environment variables'
    });
  }

  const { question, weather, language } = req.body || {};

  if (
    typeof question !== 'string' ||
    !question.trim() ||
    question.length > 500
  ) {
    return res.status(400).json({
      error: 'Invalid question'
    });
  }

  const prompt = `
Reply in ${language === 'hi-IN' ? 'Hindi' : 'English'}.

Weather information:
${JSON.stringify(weather || {}).slice(0, 4000)}

User question:
${question}

Keep the response under 100 words.
`;

  const models = [...new Set([primary, backup])];

  for (const model of models) {
    try {
      const answer = await connectModel(
        model,
        prompt,
        apiKey
      );

      return res.status(200).json({
        answer,
        model,
        fallback: model !== primary
      });

    } catch (error) {
      const reason = String(error.message || '');

      console.warn('Cosmo AI model failed:', model);

      // Do not retry explicit access or safety denials.
      if (/permission|unauthorized|safety|forbidden|invalid.api.key/i.test(reason)) {
        return res.status(403).json({
          error: 'AI access denied'
        });
      }
    }
  }

  return res.status(503).json({
    error: 'Both AI models are unavailable'
  });
}
