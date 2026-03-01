// src/lib/llm/provider.ts
// Abstraction layer - swap OpenAI / Anthropic / local without changing callers

export interface LLMMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LLMResponse {
  text: string;
  usage?: { inputTokens: number; outputTokens: number };
}

export interface LLMProvider {
  complete(messages: LLMMessage[], options?: LLMOptions): Promise<LLMResponse>;
  name: string;
}

export interface LLMOptions {
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}

// ─── OpenAI Provider ──────────────────────────────────────────────────────────

class OpenAIProvider implements LLMProvider {
  name = 'openai';
  private apiKey: string;
  private model: string;

  constructor(apiKey: string, model = 'gpt-4o') {
    this.apiKey = apiKey;
    this.model = model;
  }

  async complete(messages: LLMMessage[], options: LLMOptions = {}): Promise<LLMResponse> {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.model,
        messages,
        temperature: options.temperature ?? 0.1,
        max_tokens: options.maxTokens ?? 4000,
        response_format: options.jsonMode ? { type: 'json_object' } : undefined,
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`OpenAI error: ${err}`);
    }

    const data = await res.json();
    return {
      text: data.choices[0].message.content,
      usage: {
        inputTokens: data.usage.prompt_tokens,
        outputTokens: data.usage.completion_tokens,
      },
    };
  }
}

// ─── Anthropic Provider ───────────────────────────────────────────────────────

class AnthropicProvider implements LLMProvider {
  name = 'anthropic';
  private apiKey: string;
  private model: string;

  constructor(apiKey: string, model = 'claude-3-5-sonnet-20241022') {
    this.apiKey = apiKey;
    this.model = model;
  }

  async complete(messages: LLMMessage[], options: LLMOptions = {}): Promise<LLMResponse> {
    const system = messages.find((m) => m.role === 'system')?.content;
    const userMessages = messages.filter((m) => m.role !== 'system');

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: options.maxTokens ?? 4000,
        system,
        messages: userMessages.map((m) => ({ role: m.role, content: m.content })),
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Anthropic error: ${err}`);
    }

    const data = await res.json();
    return {
      text: data.content[0].text,
      usage: {
        inputTokens: data.usage.input_tokens,
        outputTokens: data.usage.output_tokens,
      },
    };
  }
}

// ─── Mock Provider (for tests / no API key) ───────────────────────────────────

class MockProvider implements LLMProvider {
  name = 'mock';

  async complete(_messages: LLMMessage[], _options: LLMOptions = {}): Promise<LLMResponse> {
    // Returns a minimal valid GuaranteesSchema JSON
    const mockData = {
      insurer: { name: 'Mutuelle Test', plan: 'Formule Confort', contract_id: null },
      effective_date: '2024-01-01',
      dental: {
        preventive_care: { annual_ceiling_eur: null, per_act_ceiling_eur: null, coverage_type: 'unknown', coverage_value: null, basket_100_pct: false, notes: 'Non spécifié (document test)' },
        conservative: { annual_ceiling_eur: null, per_act_ceiling_eur: null, coverage_type: 'percent_brss', coverage_value: 70, basket_100_pct: true, notes: null },
        prosthetics: { annual_ceiling_eur: 1200, per_act_ceiling_eur: null, coverage_type: 'flat_eur', coverage_value: 300, basket_100_pct: false, notes: 'Plafond annuel 1200€' },
        implants: { annual_ceiling_eur: 1000, per_act_ceiling_eur: 500, coverage_type: 'flat_eur', coverage_value: 500, basket_100_pct: false, notes: null },
        periodontics: { annual_ceiling_eur: null, per_act_ceiling_eur: null, coverage_type: 'unknown', coverage_value: null, basket_100_pct: false, notes: 'Non couvert selon document' },
        orthodontics: { annual_ceiling_eur: 800, per_act_ceiling_eur: null, coverage_type: 'flat_eur', coverage_value: 800, basket_100_pct: false, notes: 'Adultes non couverts' },
      },
      waiting_periods: [{ category: 'implants', months: 6 }],
      exclusions: ['Implants en dehors du réseau', 'Traitements esthétiques purs'],
      network_rules: ['Réseau Santéclair recommandé pour majoration'],
      confidence: {
        ocr_quality: 75,
        extraction_quality: 60,
        overall: 65,
        uncertainties: [
          'Document simulé - données non réelles',
          'BRSS non précisée pour soins conservateurs',
          'Plafond orthodontie adulte ambigu',
        ],
      },
    };
    return { text: JSON.stringify(mockData) };
  }
}

// ─── Factory ──────────────────────────────────────────────────────────────────

export function createLLMProvider(): LLMProvider {
  const provider = process.env.LLM_PROVIDER || 'mock';

  if (provider === 'openai') {
    const key = process.env.OPENAI_API_KEY;
    if (!key) throw new Error('OPENAI_API_KEY manquant');
    return new OpenAIProvider(key, process.env.OPENAI_MODEL);
  }

  if (provider === 'anthropic') {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) throw new Error('ANTHROPIC_API_KEY manquant');
    return new AnthropicProvider(key, process.env.ANTHROPIC_MODEL);
  }

  // Default: mock (no API key needed)
  console.warn('[LLM] Using MOCK provider — set LLM_PROVIDER=openai or anthropic in .env');
  return new MockProvider();
}
