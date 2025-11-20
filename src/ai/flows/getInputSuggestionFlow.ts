
'use server';
/**
 * @fileOverview Provides AI-powered input suggestions for form fields in the Aircraft Tech Log.
 *
 * - getInputSuggestion - A function that generates a list of suggestions for a given form field.
 * - GetInputSuggestionInput - The input type for the getInputSuggestion function.
 * - GetInputSuggestionOutput - The return type for the getInputSuggestion function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GetInputSuggestionInputSchema = z.object({
  fieldLabel: z.string().describe('The label or name of the form field for which suggestions are needed (e.g., "Defect Description", "Action Taken").'),
  currentValue: z.string().optional().describe('The current value a user might have already typed into the field.'),
  formContext: z.string().describe('The overall context of the form (e.g., "Aircraft Technical Log").'),
});
export type GetInputSuggestionInput = z.infer<typeof GetInputSuggestionInputSchema>;

const GetInputSuggestionOutputSchema = z.object({
  suggestions: z.array(z.string()).describe('A list of 3-5 concise and relevant suggestions for the input field. These could be examples, common phrases, or corrections.'),
});
export type GetInputSuggestionOutput = z.infer<typeof GetInputSuggestionOutputSchema>;

export async function getInputSuggestion(input: GetInputSuggestionInput): Promise<GetInputSuggestionOutput> {
  return getInputSuggestionFlow(input);
}

const prompt = ai.definePrompt({
  name: 'getInputSuggestionPrompt',
  input: {schema: GetInputSuggestionInputSchema},
  output: {schema: GetInputSuggestionOutputSchema},
  prompt: `You are an AI assistant helping a pilot or aircraft maintenance engineer fill out an '{{formContext}}'.
The user is currently focused on the field labeled '{{fieldLabel}}'.
The user has so far typed: '{{#if currentValue}}{{currentValue}}{{else}}(empty){{/if}}'.

Provide 3 to 5 distinct, concise, and relevant suggestions or examples for what to write in the '{{fieldLabel}}' field.
Each suggestion should be a complete thought and directly usable.
- If the current value seems valid, you can offer common related entries or more detailed phrasings.
- If it seems incomplete or potentially incorrect, guide the user towards correct aviation terminology, format, or common entries.
- Keep each suggestion brief and directly usable.

Example for 'Defect Description' if user typed 'Pump noisy':
  - "No. 2 hydraulic pump emitting high-pitched whining noise during ground ops check."
  - "Suspect No. 2 hydraulic pump cavitation."
  - "High frequency noise from No. 2 hyd pump area."

Generate a list of suggestions for the '{{fieldLabel}}' field.`,
});

const getInputSuggestionFlow = ai.defineFlow(
  {
    name: 'getInputSuggestionFlow',
    inputSchema: GetInputSuggestionInputSchema,
    outputSchema: GetInputSuggestionOutputSchema,
  },
  async (input): Promise<GetInputSuggestionOutput> => {
    try {
      const {output} = await prompt(input);
      if (!output || !output.suggestions) {
        // Handles cases where the prompt executes successfully but returns no structured output or empty suggestions
        return { suggestions: [] };
      }
      return output;
    } catch (error) {
      console.error("Error in getInputSuggestionFlow while calling prompt:", error);
      // Handles errors during the prompt execution itself (e.g., API errors like 503)
      return { suggestions: [] }; // Return empty array on error
    }
  }
);
