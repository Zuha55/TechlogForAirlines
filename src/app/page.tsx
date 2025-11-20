
import TechLogForm from "@/components/TechLogForm";
import { Plane } from "lucide-react"; // Import the Plane icon

export default function Home() {
  return (
    <main className="container mx-auto px-2 py-6 md:px-4 md:py-8 min-h-screen flex flex-col items-center bg-background">
      <header className="mb-6 md:mb-10 text-center w-full max-w-6xl flex justify-between items-center">
        <div> {/* Placeholder for potential left-side elements like a back button or small logo */} </div>
        <div className="flex flex-col items-center">
          <h1 className="text-3xl md:text-4xl font-headline font-bold text-primary">
            TECHNICAL LOG
          </h1>
          
        </div>
        <div className="flex items-center">
           {/* Replaced placeholder Image with Plane icon */}
           <Plane className="h-10 w-10 md:h-12 md:w-12 text-primary" />
        </div>
      </header>
      
      <TechLogForm />

      <footer className="mt-12 text-center text-sm text-muted-foreground">
        <p>&copy; {new Date().getFullYear()} Aircraft Tech Log. All rights reserved.</p>
        <p className="text-xs">ENG/QA/LB/062 R3</p>
      </footer>
    </main>
  );
}
