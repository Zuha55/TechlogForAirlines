
'use server';
/**
 * @fileOverview Provides AI-powered or custom service-based suggestions for the "Log No" field.
 * This flow uses the LOG_NO_SERVICE_API_KEY to communicate with a dedicated service.
 *
 * - getLogNoSuggestion - A function that generates a list of suggestions for the Log No.
 * - LogNoSuggestionInput - The input type for the getLogNoSuggestion function.
 * - LogNoSuggestionOutput - The return type for the getLogNoSuggestion function.
 */

import {ai} from '@/ai/genkit'; // ai object for defineFlow
import {z} from 'genkit';

const LogNoSuggestionInputSchema = z.object({
  currentValue: z.string().optional().describe('The current value a user might have already typed into the Log No field.'),
});
export type LogNoSuggestionInput = z.infer<typeof LogNoSuggestionInputSchema>;

const LogNoSuggestionOutputSchema = z.object({
  suggestions: z.array(z.string()).describe('A list of 3-5 concise and relevant suggestions for the Log No field.'),
});
export type LogNoSuggestionOutput = z.infer<typeof LogNoSuggestionOutputSchema>;

export async function getLogNoSuggestion(input: LogNoSuggestionInput): Promise<LogNoSuggestionOutput> {
  return getLogNoSuggestionFlow(input);
}

const getLogNoSuggestionFlow = ai.defineFlow(
  {
    name: 'getLogNoSuggestionFlow',
    inputSchema: LogNoSuggestionInputSchema,
    outputSchema: LogNoSuggestionOutputSchema,
  },
  async (input): Promise<LogNoSuggestionOutput> => {
    const apiKey = process.env.LOG_NO_SERVICE_API_KEY;

    if (!apiKey || apiKey === "YOUR_CUSTOM_LOG_NO_API_KEY_HERE") {
      console.error("LOG_NO_SERVICE_API_KEY is not set or is still the placeholder in .env file.");
      return { suggestions: [] }; // Return empty suggestions
    }

    // IMPORTANT: Replace this placeholder URL with your actual API endpoint for Log No suggestions.
    const LOG_NO_SUGGESTION_SERVICE_ENDPOINT = 'https://your-custom-service.example.com/api/suggest-logno';

    try {
      const response = await fetch(LOG_NO_SUGGESTION_SERVICE_ENDPOINT, {
        method: 'POST', // Or 'GET', depending on your service
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`, // Adjust if your service uses a different auth scheme (e.g., 'X-API-Key')
        },
        body: JSON.stringify({ currentValue: input.currentValue }), // Adjust payload as needed
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`Error from Log No suggestion service: ${response.status} ${response.statusText}`, errorText);
        return { suggestions: [] }; // Return empty suggestions on service error
      }

      const data = await response.json();

      // Assuming your service returns an object like: { "suggestions": ["LOG001", "LOG002", "LOG003"] }
      if (data && Array.isArray(data.suggestions)) {
        return { suggestions: data.suggestions };
      } else {
        console.error("Unexpected response format from Log No service:", data);
        return { suggestions: [] }; // Return empty suggestions on unexpected format
      }
    } catch (error) {
      console.error("Failed to fetch Log No suggestions:", error);
      return { suggestions: [] }; // Return empty suggestions on network or other fetch errors
    }
  }
);
