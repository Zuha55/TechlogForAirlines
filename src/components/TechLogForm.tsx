
"use client";

import { useState, useEffect, useRef } from "react";
import * as ReactHookForm from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Lightbulb, Loader2, Mic, MicOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useToast } from "@/hooks/use-toast";
import { Label } from "@/components/ui/label";
import { getInputSuggestion, GetInputSuggestionInput } from "@/ai/flows/getInputSuggestionFlow";
import { getLogNoSuggestion, LogNoSuggestionInput } from "@/ai/flows/getLogNoSuggestionFlow";

const partSchema = z.object({
  no: z.string().optional(),
  description: z.string().optional(),
  partNo: z.string().optional(),
  snOff: z.string().optional(),
  snOn: z.string().optional(),
  batchNo: z.string().optional(),
});

const techLogSchema = z.object({
  logNo: z.string().optional(),
  aircraftRegistration: z.string().min(1, "Reg. is required"),
  
  flightNumber: z.string().optional(),
  flightDate: z.string().optional().refine(val => !val || /^\d{2}\/\d{2}\/\d{2}$/.test(val), { message: "DD/MM/YY" }),
  
  pirepInFlt: z.boolean().default(false).optional(),
  pirepOnGnd: z.boolean().default(false).optional(),
  
  maintenanceRequired: z.boolean().default(false).optional(),
  ataCode: z.string().optional(),
  isDeferredDefect: z.boolean().default(false).optional(), 
  staffNumber: z.string().optional(),
  addMddNumber: z.string().optional(),

  defectDescription: z.string().optional(),

  melApplied: z.boolean().default(false).optional(),
  defectCategory: z.enum(["A", "B", "C", "D"]).optional(),
  melReference: z.string().optional(),
  station: z.string().optional(),
  defectClearedStatus: z.string().optional(),
  expiryDtc: z.string().optional(),
  actionTaken: z.string().optional(),

  parts: z.array(partSchema).length(3).optional().default([
    { no: "1", description: "", partNo: "", snOff: "", snOn: "", batchNo: "" },
    { no: "2", description: "", partNo: "", snOff: "", snOn: "", batchNo: "" },
    { no: "3", description: "", partNo: "", snOff: "", snOn: "", batchNo: "" }
  ]),

  releaseDate: z.string().optional().refine(val => !val || /^\d{2}\/\d{2}\/\d{2}$/.test(val), { message: "DD/MM/YY" }),
  approvalNumber: z.string().optional(),
  amoApprovalNo: z.string().optional(),
});

type TechLogFormValues = z.infer<typeof techLogSchema>;

export default function TechLogForm() {
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const [logNoSuggestions, setLogNoSuggestions] = useState<string[] | null>(null);
  const [isLogNoSuggestionLoading, setIsLogNoSuggestionLoading] = useState(false);
  const [flightNumberSuggestions, setFlightNumberSuggestions] = useState<string[] | null>(null);
  const [isFlightNumberSuggestionLoading, setIsFlightNumberSuggestionLoading] = useState(false);
  const [defectDescriptionSuggestions, setDefectDescriptionSuggestions] = useState<string[] | null>(null);
  const [isDefectSuggestionLoading, setIsDefectSuggestionLoading] = useState(false);
  const [actionTakenSuggestions, setActionTakenSuggestions] = useState<string[] | null>(null);
  const [isActionTakenSuggestionLoading, setIsActionTakenSuggestionLoading] = useState(false);
  const [partsDescriptionSuggestions, setPartsDescriptionSuggestions] = useState<(string[] | null)[]>([null, null, null]);
  const [isPartsDescriptionSuggestionLoading, setIsPartsDescriptionSuggestionLoading] = useState<boolean[]>([false, false, false]);

  const [isListening, setIsListening] = useState(false);
  const speechRecognitionRef = useRef<SpeechRecognition | null>(null);
  const [isSpeechApiSupported, setIsSpeechApiSupported] = useState(false);
  const [activeSpeechField, setActiveSpeechField] = useState<"defectDescription" | "actionTaken" | null>(null);


  useEffect(() => {
    if (typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)) {
      setIsSpeechApiSupported(true);
    } else {
      setIsSpeechApiSupported(false);
    }

    return () => {
      if (speechRecognitionRef.current) {
        speechRecognitionRef.current.stop();
      }
    };
  }, []);

  const form = ReactHookForm.useForm<TechLogFormValues>({
    resolver: zodResolver(techLogSchema),
    defaultValues: {
      aircraftRegistration: "",
      flightNumber: "",
      flightDate: "",
      logNo: "", 
      pirepInFlt: false, 
      pirepOnGnd: false,
      maintenanceRequired: false, 
      ataCode: "", 
      isDeferredDefect: false, 
      staffNumber: "", 
      addMddNumber: "", 
      defectDescription: "", 
      melApplied: false, 
      defectCategory: undefined,
      melReference: "",
      station: "", 
      defectClearedStatus: "", 
      expiryDtc: "",
      actionTaken: "",
      parts: [
        { no: "1", description: "", partNo: "", snOff: "", snOn: "", batchNo: "" },
        { no: "2", description: "", partNo: "", snOff: "", snOn: "", batchNo: "" },
        { no: "3", description: "", partNo: "", snOff: "", snOn: "", batchNo: "" },
      ],
      releaseDate: "", 
      approvalNumber: "", 
      amoApprovalNo: "", 
    },
  });

  const fetchGenericSuggestions = async (
    fieldLabel: string, 
    currentValue: string | undefined, 
    setLoading: (loading: boolean) => void, 
    setSuggestions: (suggestions: string[] | null) => void,
    minLength: number = 5
  ) => {
    if (!currentValue || currentValue.trim().length < minLength) {
      setSuggestions(null);
      return;
    }
    setLoading(true);
    setSuggestions(null);
    try {
      const suggestionInput: GetInputSuggestionInput = {
        fieldLabel,
        currentValue,
        formContext: "Aircraft Technical Log"
      };
      const result = await getInputSuggestion(suggestionInput);
      setSuggestions(result.suggestions);
    } catch (error) {
      console.error(`Error fetching ${fieldLabel} suggestion:`, error);
      toast({ title: "Suggestion Error", description: `Could not load ${fieldLabel.toLowerCase()} suggestions.`, variant: "destructive"});
      setSuggestions([]);
    } finally {
      setLoading(false);
    }
  };
  
  const handleFetchLogNoSuggestion = async (currentValue?: string) => {
    if (!currentValue || currentValue.trim().length < 1) { // Min length 1 for Log No
        setLogNoSuggestions(null);
        return;
    }
    setIsLogNoSuggestionLoading(true);
    setLogNoSuggestions(null);
    try {
        const suggestionInput: LogNoSuggestionInput = { currentValue };
        const result = await getLogNoSuggestion(suggestionInput);
        setLogNoSuggestions(result.suggestions);
    } catch (error) {
        console.error("Error fetching Log No suggestion:", error);
        toast({ title: "Log No Suggestion Error", description: "Could not load Log No suggestions.", variant: "destructive"});
        setLogNoSuggestions([]);
    } finally {
        setIsLogNoSuggestionLoading(false);
    }
  };

  const handleFetchFlightNumberSuggestion = (currentValue?: string) => {
    fetchGenericSuggestions("Flight Number", currentValue, setIsFlightNumberSuggestionLoading, setFlightNumberSuggestions, 3);
  };

  const handleFetchDefectSuggestion = (currentValue?: string) => {
    fetchGenericSuggestions("Defect Description", currentValue, setIsDefectSuggestionLoading, setDefectDescriptionSuggestions);
  };

  const handleFetchActionTakenSuggestion = (currentValue?: string) => {
    fetchGenericSuggestions("Action Taken", currentValue, setIsActionTakenSuggestionLoading, setActionTakenSuggestions);
  };

  const handleFetchPartDescriptionSuggestion = (partIndex: number, currentValue?: string) => {
    fetchGenericSuggestions(
      `Part ${partIndex + 1} Description`, 
      currentValue,
      (loading) => {
        const updatedLoadingStates = [...isPartsDescriptionSuggestionLoading];
        updatedLoadingStates[partIndex] = loading;
        setIsPartsDescriptionSuggestionLoading(updatedLoadingStates);
      },
      (suggestions) => {
        const updatedSuggestions = [...partsDescriptionSuggestions];
        updatedSuggestions[partIndex] = suggestions;
        setPartsDescriptionSuggestions(updatedSuggestions);
      },
      3 
    );
  };

  const handleToggleListening = (field: "defectDescription" | "actionTaken") => {
    if (!isSpeechApiSupported) {
      toast({ title: "Voice input not supported", description: "Your browser does not support the Web Speech API.", variant: "destructive" });
      return;
    }
  
    const SpeechRecognitionAPI = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  
    if (isListening && activeSpeechField === field) {
      if (speechRecognitionRef.current) {
        speechRecognitionRef.current.stop();
      }
      setIsListening(false);
      setActiveSpeechField(null);
    } else {
      if (speechRecognitionRef.current && isListening) { 
        speechRecognitionRef.current.stop();
      }

      const recognition = new SpeechRecognitionAPI();
      recognition.continuous = false; 
      recognition.interimResults = false; 
      recognition.lang = 'en-US';
  
      recognition.onstart = () => {
        setIsListening(true);
        setActiveSpeechField(field);
        toast({ title: "Listening...", description: "Speak into your microphone.", duration: 3000 });
      };
  
      recognition.onresult = (event: SpeechRecognitionEvent) => {
        let transcript = "";
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            transcript += event.results[i][0].transcript;
          }
        }
  
        if (transcript) {
          const currentDescription = form.getValues(field) || "";
          const newDescription = currentDescription ? currentDescription + " " + transcript.trim() : transcript.trim();
          form.setValue(field, newDescription, { shouldValidate: true, shouldDirty: true });
        }
      };
  
      recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        console.error("Speech recognition error", event.error);
        let message = "An error occurred during voice input.";
        if (event.error === 'no-speech') message = "No speech was detected. Please try again.";
        if (event.error === 'audio-capture') message = "Microphone not found or is not working.";
        if (event.error === 'not-allowed') message = "Microphone permission denied. Please check your browser settings to enable microphone access for this site.";
        toast({ title: "Voice Input Error", description: message, variant: "destructive" });
        setIsListening(false);
        setActiveSpeechField(null);
      };
  
      recognition.onend = () => {
        setIsListening(false);
        setActiveSpeechField(null);
      };
  
      speechRecognitionRef.current = recognition;
      try {
        recognition.start();
      } catch (e) {
        console.error("Error starting speech recognition:", e);
        toast({ title: "Voice input error", description: "Could not start voice input.", variant: "destructive" });
        setIsListening(false);
        setActiveSpeechField(null);
      }
    }
  };


  const onSubmit: ReactHookForm.SubmitHandler<TechLogFormValues> = async (values) => {
    setIsLoading(true);
    console.log("Tech Log Submitted:", values);
    await new Promise(resolve => setTimeout(resolve, 1500)); 
    toast({
      title: "Tech Log Submitted",
      description: "The aircraft technical log has been successfully recorded.",
    });
    setIsLoading(false);
    form.reset(); 
    setLogNoSuggestions(null);
    setFlightNumberSuggestions(null);
    setDefectDescriptionSuggestions(null);
    setActionTakenSuggestions(null);
    setPartsDescriptionSuggestions([null, null, null]);
  }

  const renderSuggestions = (
    suggestions: string[] | null, 
    isLoading: boolean, 
    fieldKey: ReactHookForm.FieldPath<TechLogFormValues>,
    clearSuggestions: () => void,
    partIndex?: number
  ) => {
    if (isLoading) {
      return (
        <FormDescription className="text-xs text-muted-foreground flex items-center mt-1">
          <Loader2 className="w-3 h-3 mr-1 animate-spin" />
          Loading suggestions...
        </FormDescription>
      );
    }
    if (suggestions && suggestions.length > 0) {
      return (
        <div className="mt-1 p-1 bg-blue-50 border border-blue-200 rounded-sm space-y-1">
          <p className="text-xs text-muted-foreground">Suggestions:</p>
          {suggestions.map((suggestion, index) => (
            <Button
              key={index}
              type="button"
              variant="outline"
              size="sm"
              className="text-xs h-auto py-1 px-2 mr-1 mb-1 bg-white hover:bg-blue-100"
              onClick={() => {
                if (typeof partIndex === 'number') {
                  form.setValue(`parts.${partIndex}.description` as const, suggestion, { shouldValidate: true, shouldDirty: true });
                } else {
                  form.setValue(fieldKey, suggestion, { shouldValidate: true, shouldDirty: true });
                }
                clearSuggestions();
              }}
            >
              {suggestion}
            </Button>
          ))}
        </div>
      );
    }
    if (suggestions && suggestions.length === 0 && !isLoading) { // Ensure not to show "No specific suggestions" when it's just not loaded yet
      return (
        <FormDescription className="text-xs text-muted-foreground mt-1">
          No specific suggestions available, or input too short.
        </FormDescription>
      );
    }
    return null;
  };

  return (
    <Card className="w-full max-w-6xl shadow-lg border-2 border-black">
      <CardContent className="p-2 md:p-4">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">

            <div className="flex flex-col gap-2 border-b border-black pb-2">
              <div className="flex flex-row gap-2 items-end">
                  <FormField control={form.control} name="logNo" render={({ field }) => (
                    <FormItem className="flex-1">
                      <FormLabel className="text-xs">LOG NO</FormLabel>
                       <div className="relative flex items-center">
                        <FormControl>
                          <Input 
                            className="h-8 text-sm border-black rounded-none pr-8" 
                            {...field}
                            onBlur={(e) => {
                                field.onBlur(); 
                                handleFetchLogNoSuggestion(e.target.value);
                            }}
                          />
                        </FormControl>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleFetchLogNoSuggestion(form.getValues("logNo"))}
                          className="absolute right-0 top-1/2 transform -translate-y-1/2 h-7 w-7 text-gray-500 hover:text-black"
                          title="Get AI Suggestions for Log No"
                          disabled={isLogNoSuggestionLoading || isListening || !field.value || field.value.trim().length < 1}
                        >
                          <Lightbulb className={`h-4 w-4 ${isLogNoSuggestionLoading ? "animate-pulse text-yellow-500" : "text-yellow-500" }`} />
                        </Button>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="aircraftRegistration" render={({ field }) => (
                    <FormItem className="flex-[2]">
                      <FormLabel className="text-xs">AIRCRAFT REGISTRATION</FormLabel>
                      <FormControl><Input className="h-8 text-sm font-bold border-black rounded-none" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
              </div>
              {renderSuggestions(logNoSuggestions, isLogNoSuggestionLoading, "logNo", () => setLogNoSuggestions(null))}
            </div>
            
            <div className="space-y-1 border-b border-black pb-2">
              <div className="grid grid-cols-4 md:grid-cols-8 gap-1 items-end">
                <FormField control={form.control} name="flightNumber" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs mb-0.5 block text-left self-start">FLT NO</FormLabel>
                    <div className="relative flex items-center">
                      <FormControl>
                        <Input 
                          className="h-8 text-sm border-black rounded-none pr-8" 
                          {...field} 
                          onBlur={(e) => {
                            field.onBlur(); 
                            handleFetchFlightNumberSuggestion(e.target.value);
                          }}
                        />
                      </FormControl>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleFetchFlightNumberSuggestion(form.getValues("flightNumber"))}
                        className="absolute right-0 top-1/2 transform -translate-y-1/2 h-7 w-7 text-gray-500 hover:text-black"
                        title="Get AI Suggestions for Flight Number"
                        disabled={isFlightNumberSuggestionLoading || isListening || !field.value || field.value.trim().length < 3}
                      >
                        <Lightbulb className={`h-4 w-4 ${isFlightNumberSuggestionLoading ? "animate-pulse text-yellow-500" : "text-yellow-500" }`} />
                      </Button>
                    </div>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="flightDate" render={({ field }) => (
                  <FormItem><FormLabel className="text-xs mb-0.5 block text-left self-start">DATE</FormLabel><FormControl><Input placeholder="DD/MM/YY" className="h-8 text-sm border-black rounded-none" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                
                <FormItem className="col-span-1"> 
                  <FormLabel className="text-xs mb-0.5 block text-left self-start">PIREP</FormLabel>
                  <div className="flex items-center space-x-2 h-8 border border-black px-1 rounded-none">
                    <FormField control={form.control} name="pirepInFlt" render={({ field }) => (
                      <FormItem className="flex items-center space-x-1">
                         <FormControl><Checkbox id="pirepInFlt" checked={field.value} onCheckedChange={field.onChange} className="h-3 w-3 border-black data-[state=checked]:bg-black data-[state=checked]:text-white" /></FormControl>
                         <Label htmlFor="pirepInFlt" className="text-xs font-normal">IN FLT</Label>
                      </FormItem>
                    )} />
                     <FormField control={form.control} name="pirepOnGnd" render={({ field }) => (
                      <FormItem className="flex items-center space-x-1">
                         <FormControl><Checkbox id="pirepOnGnd" checked={field.value} onCheckedChange={field.onChange} className="h-3 w-3 border-black data-[state=checked]:bg-black data-[state=checked]:text-white" /></FormControl>
                         <Label htmlFor="pirepOnGnd" className="text-xs font-normal">ON GND</Label>
                      </FormItem>
                    )} />
                  </div>
                </FormItem>

                <FormField control={form.control} name="maintenanceRequired" render={({ field }) => (
                    <FormItem className="flex flex-col items-start justify-end">
                        <FormLabel className="text-xs mb-0.5 block text-left self-start">MAINT</FormLabel>
                        <FormControl>
                          <div className="flex items-center justify-center h-8 w-full border border-black rounded-none">
                              <Checkbox checked={field.value} onCheckedChange={field.onChange} className="h-3 w-3 border-black data-[state=checked]:bg-black data-[state=checked]:text-white" />
                          </div>
                        </FormControl>
                    </FormItem>
                )} />
                <FormField control={form.control} name="ataCode" render={({ field }) => (
                  <FormItem><FormLabel className="text-xs mb-0.5 block text-left self-start">ATA</FormLabel><FormControl><Input className="h-8 text-sm border-black rounded-none" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="isDeferredDefect" render={({ field }) => (
                    <FormItem className="flex flex-col items-start justify-end">
                        <FormLabel className="text-xs mb-0.5 block text-left self-start">DEFERRAL</FormLabel>
                         <FormControl>
                          <div className="flex items-center justify-center h-8 w-full border border-black rounded-none">
                              <Checkbox checked={field.value} onCheckedChange={field.onChange} className="h-3 w-3 border-black data-[state=checked]:bg-black data-[state=checked]:text-white" />
                          </div>
                        </FormControl>
                    </FormItem>
                )} />
                <FormField control={form.control} name="staffNumber" render={({ field }) => (
                  <FormItem><FormLabel className="text-xs mb-0.5 block text-left self-start">STAFF NO</FormLabel><FormControl><Input className="h-8 text-sm border-black rounded-none" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="addMddNumber" render={({ field }) => (
                  <FormItem><FormLabel className="text-xs mb-0.5 block text-left self-start">ADD/MDD NO</FormLabel><FormControl><Input className="h-8 text-sm border-black rounded-none" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
              </div>
              <div className="pl-1"> 
                 {renderSuggestions(flightNumberSuggestions, isFlightNumberSuggestionLoading, "flightNumber", () => setFlightNumberSuggestions(null))}
              </div>
            </div>
            
             <FormField control={form.control} name="defectDescription" render={({ field }) => (
              <FormItem className="border-b border-black pb-2">
                <FormLabel className="text-xs flex items-center self-start">
                  DEFECT DESCRIPTION (e.g., CTR TANK PUMP 2 LO PRESSURE)
                </FormLabel>
                <div className="relative flex items-center">
                  <FormControl>
                    <Textarea 
                      className="h-12 text-sm border-black rounded-none resize-none pr-20" 
                      {...field} 
                      onBlur={(e) => {
                        field.onBlur(); 
                        handleFetchDefectSuggestion(e.target.value);
                      }}
                    />
                  </FormControl>
                  {isSpeechApiSupported && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleToggleListening("defectDescription")}
                      className="absolute right-1 top-1/2 transform -translate-y-1/2 h-7 w-7 text-gray-500 hover:text-black"
                      title={isListening && activeSpeechField === "defectDescription" ? "Stop listening" : "Start voice input for Defect Description"}
                      disabled={isDefectSuggestionLoading || (isListening && activeSpeechField !== "defectDescription")} 
                    >
                      {isListening && activeSpeechField === "defectDescription" ? <MicOff className="h-4 w-4 text-red-500" /> : <Mic className="h-4 w-4" />}
                    </Button>
                  )}
                   <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleFetchDefectSuggestion(form.getValues("defectDescription"))}
                      className="absolute right-8 top-1/2 transform -translate-y-1/2 h-7 w-7 text-gray-500 hover:text-black" 
                      title="Get AI Suggestions for Defect Description"
                      disabled={isDefectSuggestionLoading || isListening || !field.value || field.value.trim().length < 5}
                    >
                      <Lightbulb className={`h-4 w-4 ${isDefectSuggestionLoading ? "animate-pulse text-yellow-500" : "text-yellow-500" }`} />
                    </Button>
                </div>
                {renderSuggestions(defectDescriptionSuggestions, isDefectSuggestionLoading, "defectDescription", () => setDefectDescriptionSuggestions(null))}
                <FormMessage />
              </FormItem>
            )} />

            <div className="grid grid-cols-12 gap-1 border-b border-black pb-1 items-end">
              <FormLabel className="text-xs col-span-3 self-center text-left">RECTIFICATION/ACTION TAKEN</FormLabel>
              <FormField control={form.control} name="melApplied" render={({ field }) => (
                  <FormItem className="flex items-center space-x-1 col-span-1 self-center h-6">
                    <Label htmlFor="melApplied" className="text-xs font-normal">MEL Y/N</Label>
                    <FormControl><Checkbox id="melApplied" checked={field.value} onCheckedChange={field.onChange} className="h-3 w-3 border-black data-[state=checked]:bg-black data-[state=checked]:text-white" /></FormControl>
                  </FormItem>
              )} />
              <FormField control={form.control} name="defectCategory" render={({ field }) => (
                <FormItem className="col-span-2">
                  <FormLabel className="text-xs mb-0.5 block text-left self-start">CAT</FormLabel>
                  <FormControl>
                    <RadioGroup onValueChange={field.onChange} defaultValue={field.value} className="flex space-x-1 h-6 items-center">
                      {(["A", "B", "C", "D"] as const).map(cat => (
                        <FormItem key={cat} className="flex items-center space-x-0.5">
                          <FormControl><RadioGroupItem value={cat} id={`cat-${cat}`} className="h-3 w-3 border-black text-black data-[state=checked]:border-black" /></FormControl>
                          <Label htmlFor={`cat-${cat}`} className="text-xs font-normal">{cat}</Label>
                        </FormItem>
                      ))}
                    </RadioGroup>
                  </FormControl>
                </FormItem>
              )} />
              <FormField control={form.control} name="melReference" render={({ field }) => (
                <FormItem className="col-span-2"><FormLabel className="text-xs mb-0.5 block text-left self-start">MEL/CDL REF</FormLabel><FormControl><Input className="h-6 text-xs border-black rounded-none" {...field} /></FormControl></FormItem>
              )} />
               <FormField control={form.control} name="station" render={({ field }) => (
                <FormItem className="col-span-1"><FormLabel className="text-xs mb-0.5 block text-left self-start">STN</FormLabel><FormControl><Input className="h-6 text-xs border-black rounded-none" {...field} /></FormControl></FormItem>
              )} />
                <FormField control={form.control} name="defectClearedStatus" render={({ field }) => (
                <FormItem className="col-span-2"><FormLabel className="text-xs mb-0.5 block text-left self-start">DEF CLRD/DEFER CODE</FormLabel><FormControl><Input className="h-6 text-xs border-black rounded-none" {...field} /></FormControl></FormItem>
              )} />
              <FormField control={form.control} name="expiryDtc" render={({ field }) => (
                <FormItem className="col-span-1"><FormLabel className="text-xs mb-0.5 block text-left self-start">EXPIRY DTC</FormLabel><FormControl><Input className="h-6 text-xs border-black rounded-none" {...field} /></FormControl></FormItem>
              )} />
            </div>
            
             <FormField control={form.control} name="actionTaken" render={({ field }) => (
              <FormItem className="border-b border-black pb-2">
                 <FormLabel className="text-xs text-left block self-start">ACTION TAKEN</FormLabel>
                <div className="relative flex items-center">
                  <FormControl>
                    <Textarea 
                      placeholder="Details..." 
                      className="h-24 text-sm border-black rounded-none resize-y pr-20" 
                      {...field} 
                      onBlur={(e) => {
                        field.onBlur();
                        handleFetchActionTakenSuggestion(e.target.value);
                      }}
                    />
                  </FormControl>
                  {isSpeechApiSupported && (
                     <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleToggleListening("actionTaken")}
                      className="absolute right-1 top-1/2 transform -translate-y-1/2 h-7 w-7 text-gray-500 hover:text-black"
                      title={isListening && activeSpeechField === "actionTaken" ? "Stop listening" : "Start voice input for Action Taken"}
                      disabled={isActionTakenSuggestionLoading || (isListening && activeSpeechField !== "actionTaken")}
                    >
                      {isListening && activeSpeechField === "actionTaken" ? <MicOff className="h-4 w-4 text-red-500" /> : <Mic className="h-4 w-4" />}
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => handleFetchActionTakenSuggestion(form.getValues("actionTaken"))}
                    className="absolute right-8 top-1/2 transform -translate-y-1/2 h-7 w-7 text-gray-500 hover:text-black"
                    title="Get AI Suggestions for Action Taken"
                    disabled={isActionTakenSuggestionLoading || isListening || !field.value || field.value.trim().length < 5}
                  >
                    <Lightbulb className={`h-4 w-4 ${isActionTakenSuggestionLoading ? "animate-pulse text-yellow-500" : "text-yellow-500"}`} />
                  </Button>
                </div>
                {renderSuggestions(actionTakenSuggestions, isActionTakenSuggestionLoading, "actionTaken", () => setActionTakenSuggestions(null))}
                <FormMessage />
              </FormItem>
            )} />

            <div className="border-b border-black pb-1">
               <FormLabel className="text-xs block mb-0.5 text-left self-start">PARTS USED</FormLabel>
              <div className="grid grid-cols-[20px_2fr_1fr_1fr_1fr_1fr] gap-px bg-black border-l border-t border-black -mb-px">
                {["NO", "DESCRIPTION", "PART NO", "S/N OFF", "S/N ON", "BATCH NO"].map(header => (
                  <div key={header} className="bg-gray-200 p-1 text-xs font-medium text-center border-r border-b border-black">{header}</div>
                ))}
              </div>
              {form.watch("parts")?.map((_, index) => (
                <div key={index} className="grid grid-cols-[20px_2fr_1fr_1fr_1fr_1fr] gap-px bg-black border-l border-black items-stretch -mb-px">
                  <FormField control={form.control} name={`parts.${index}.no`} render={({ field }) => (
                     <FormItem className="bg-white h-full flex items-center justify-center border-r border-b border-black"><FormControl><Input className="h-full text-xs border-none rounded-none text-center w-full p-0.5" {...field} readOnly /></FormControl></FormItem>
                  )} />
                  <FormField control={form.control} name={`parts.${index}.description`} render={({ field }) => (
                    <FormItem className="bg-white h-full flex items-center border-r border-b border-black relative">
                      <FormControl>
                        <Input 
                          className="h-full text-xs border-none rounded-none w-full px-1 pr-8" {...field} 
                          onBlur={(e) => {
                            field.onBlur();
                            handleFetchPartDescriptionSuggestion(index, e.target.value);
                          }}
                        />
                      </FormControl>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleFetchPartDescriptionSuggestion(index, form.getValues(`parts.${index}.description`))}
                        className="absolute right-0 top-1/2 transform -translate-y-1/2 h-6 w-6 text-gray-400 hover:text-black"
                        title={`Get AI Suggestions for Part ${index + 1} Description`}
                        disabled={isPartsDescriptionSuggestionLoading[index] || isListening || !field.value || field.value.trim().length < 3}
                      >
                        <Lightbulb className={`h-3 w-3 ${isPartsDescriptionSuggestionLoading[index] ? "animate-pulse text-yellow-500" : "text-yellow-500"}`} />
                      </Button>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name={`parts.${index}.partNo`} render={({ field }) => (
                    <FormItem className="bg-white h-full flex items-center border-r border-b border-black"><FormControl><Input className="h-full text-xs border-none rounded-none w-full px-1" {...field} /></FormControl></FormItem>
                  )} />
                  <FormField control={form.control} name={`parts.${index}.snOff`} render={({ field }) => (
                   <FormItem className="bg-white h-full flex items-center border-r border-b border-black"><FormControl><Input className="h-full text-xs border-none rounded-none w-full px-1" {...field} /></FormControl></FormItem>
                  )} />
                  <FormField control={form.control} name={`parts.${index}.snOn`} render={({ field }) => (
                    <FormItem className="bg-white h-full flex items-center border-r border-b border-black"><FormControl><Input className="h-full text-xs border-none rounded-none w-full px-1" {...field} /></FormControl></FormItem>
                  )} />
                  <FormField control={form.control} name={`parts.${index}.batchNo`} render={({ field }) => (
                    <FormItem className="bg-white h-full flex items-center border-r border-b border-black"><FormControl><Input className="h-full text-xs border-none rounded-none w-full px-1" {...field} /></FormControl></FormItem>
                  )} />
                  <div className="col-span-full bg-white border-r border-b border-black pl-[20px] pr-1"> 
                    {renderSuggestions(
                      partsDescriptionSuggestions[index], 
                      isPartsDescriptionSuggestionLoading[index], 
                      `parts.${index}.description` as const,
                      () => {
                        const newSuggestions = [...partsDescriptionSuggestions];
                        newSuggestions[index] = null;
                        setPartsDescriptionSuggestions(newSuggestions);
                      },
                      index
                    )}
                  </div>
                </div>
              ))}
            </div>
            
            <div className="space-y-2 pt-2">
              <p className="text-xs font-semibold text-center">CERTIFICATE OF RELEASE TO SERVICE</p>
              <p className="text-xs text-center">*Certifies that the work specified, except as otherwise specified, was carried out in accordance with CAASL IS 145 and in respect to that work the aircraft/aircraft component is considered ready for release to service.</p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 items-end">
                <FormField control={form.control} name="amoApprovalNo" render={({ field }) => (
                  <FormItem className="col-span-1 md:col-span-1"><FormLabel className="text-xs">CAASL AMO Approval No:</FormLabel><FormControl><Input className="h-8 text-sm border-black rounded-none" {...field} /></FormControl></FormItem>
                )} />
                <FormField control={form.control} name="releaseDate" render={({ field }) => (
                  <FormItem className="col-span-1 md:col-span-1"><FormLabel className="text-xs">DATE</FormLabel><FormControl><Input placeholder="DD/MM/YY" className="h-8 text-sm border-black rounded-none" {...field} /></FormControl></FormItem>
                )} />
                <FormItem className="col-span-1 md:col-span-1">
                  <FormLabel className="text-xs">*SIG:</FormLabel>
                  <div className="w-full h-8 border border-black rounded-none bg-gray-100 flex items-center justify-center text-xs text-muted-foreground">
                    [ Digital Signature Placeholder ]
                  </div>
                </FormItem>
                <FormField control={form.control} name="approvalNumber" render={({ field }) => (
                  <FormItem className="col-span-1 md:col-span-1"><FormLabel className="text-xs">APP NO:</FormLabel><FormControl><Input className="h-8 text-sm border-black rounded-none" {...field} /></FormControl></FormItem>
                )} />
              </div>
            </div>

            <Button 
              type="submit" 
              className="w-full mt-6" 
              disabled={
                isLoading || 
                isLogNoSuggestionLoading ||
                isFlightNumberSuggestionLoading ||
                isDefectSuggestionLoading || 
                isActionTakenSuggestionLoading || 
                isPartsDescriptionSuggestionLoading.some(loading => loading) || 
                isListening
              }
            >
              {isLoading ? "Submitting..." : isListening? "Listening..." : "Submit Log Entry"}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
