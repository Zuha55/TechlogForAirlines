
import { config } from 'dotenv';
config();

// Example: import '@/ai/flows/my-new-flow.ts';
// Ensure any flows you create are imported here for Genkit dev tools to pick them up.
import '@/ai/flows/getInputSuggestionFlow';
import '@/ai/flows/getLogNoSuggestionFlow';
