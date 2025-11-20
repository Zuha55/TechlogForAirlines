
# Aircraft Tech Log Application

This is a Next.js application built with Firebase Studio for managing Aircraft Technical Logs. Pilots and maintenance crew can use this application to record flight details, aircraft status, defects, and maintenance actions.

To get started, run the application and navigate to the home page. The main functionality is within `src/app/page.tsx` and the form component `src/components/TechLogForm.tsx`.

## Features

- Tabbed interface for easy data entry across different sections of a tech log
- Form validation using Zod.
- Built with Next.js, React, ShadCN UI components, and Tailwind CSS.
- Genkit is integrated for potential future AI-powered features.

## Development

- To run the Next.js development server: `npm run dev`
- To run the Genkit development server (if AI flows are added): `npm run genkit:dev`

Look at `src/app/page.tsx` to see the main page structure.
The core form logic is in `src/components/TechLogForm.tsx`.
