
import dotenv from "dotenv";
dotenv.config();
import OpenAI from 'openai';

if (!process.env.AI_API_KEY) {
  throw new Error('AI_API_KEY não está configurada no ficheiro .env');
}

const openai = new OpenAI({
  apiKey: process.env.AI_API_KEY,
  baseURL: process.env.AI_BASE_URL || 'https://api.openai.com/v1',
});

async function testarIA() {
  try {
    const resposta = await openai.chat.completions.create({
      model: process.env.AI_MODEL || 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'És um assistente educativo que explica questões de exames em português.',
        },
        {
          role: 'user',
          content: 'Explica, de forma simples, o que é a fotossíntese.',
        },
      ],
    });

    console.log('\nResposta da IA:\n');
    console.log(resposta.choices[0].message.content);
  } catch (erro) {
    console.error('Erro ao comunicar com a IA:');
    console.error(erro.status || erro.message);
  }
}

testarIA();
