import React, { useState } from "react";
import { useTriageCitizenQuery } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Mic, Send, StopCircle, RefreshCcw, CheckCircle2, Bot, Ticket } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";

const URGENCY_COLORS: Record<number, { bg: string; label: string }> = {
  5: { bg: "bg-red-500 text-white", label: "Critical" },
  4: { bg: "bg-orange-500 text-white", label: "High" },
  3: { bg: "bg-amber-400 text-black", label: "Medium" },
  2: { bg: "bg-blue-500 text-white", label: "Low" },
  1: { bg: "bg-slate-400 text-white", label: "Minimal" },
};

export default function Triage() {
  const [message, setMessage] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const { toast } = useToast();

  const triageMutation = useTriageCitizenQuery();

  const toggleRecording = () => {
    if (isRecording) {
      setIsRecording(false);
      setMessage(prev => prev + (prev ? " " : "") + "Bijli ka bill bohot zyada aaya hai, isko check karo kripya.");
    } else {
      setIsRecording(true);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    triageMutation.mutate(
      { data: { message, inputMethod: "text" } },
      {
        onSuccess: () => toast({ title: "Query processed", description: "Ticket created and routed successfully." }),
        onError: () => toast({ title: "Failed to process query", variant: "destructive" }),
      }
    );
  };

  const resetForm = () => {
    setMessage("");
    triageMutation.reset();
  };

  const urgency = triageMutation.data?.urgencyScore ?? 3;
  const urgencyMeta = URGENCY_COLORS[urgency] ?? URGENCY_COLORS[3];

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Citizen Triage Intake</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Submit a citizen's raw complaint for AI classification, department routing, and ticket creation.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {/* Input card */}
        <Card className="flex flex-col shadow-sm">
          <CardHeader className="pb-3 border-b">
            <CardTitle className="text-base">Citizen Query</CardTitle>
            <CardDescription>Hindi, English, Hinglish, or any Indian language.</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col gap-4 pt-4">
            <form id="triage-form" onSubmit={handleSubmit} className="flex-1 flex flex-col gap-4">
              <Textarea
                placeholder="Type or paste the citizen's complaint here..."
                className="flex-1 min-h-[180px] resize-none text-base"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                disabled={triageMutation.isPending || triageMutation.isSuccess}
              />
            </form>

            <Button
              type="button"
              variant={isRecording ? "destructive" : "outline"}
              className="w-full gap-2"
              onClick={toggleRecording}
              disabled={triageMutation.isPending || triageMutation.isSuccess}
            >
              {isRecording ? <StopCircle className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {isRecording ? "Recording... (click to stop)" : "Voice Input"}
            </Button>
          </CardContent>
          <CardFooter className="border-t pt-4">
            <Button
              type="submit"
              form="triage-form"
              className="w-full gap-2 font-semibold"
              size="lg"
              disabled={!message.trim() || triageMutation.isPending || triageMutation.isSuccess}
            >
              {triageMutation.isPending ? (
                <><RefreshCcw className="h-4 w-4 animate-spin" /> Analyzing...</>
              ) : (
                <><Send className="h-4 w-4" /> Process &amp; Route</>
              )}
            </Button>
          </CardFooter>
        </Card>

        {/* Result card */}
        <Card className={`flex flex-col transition-all duration-300 shadow-sm ${triageMutation.isSuccess ? "border-primary ring-1 ring-primary/30" : ""}`}>
          <CardHeader className="pb-3 border-b">
            <CardTitle className="text-base flex items-center gap-2">
              <Bot className="h-4 w-4 text-primary" /> AI Triage Result
            </CardTitle>
            <CardDescription>Automated routing, intent, and summary.</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-center pt-4">
            {triageMutation.isPending ? (
              <div className="flex flex-col items-center justify-center space-y-4 text-muted-foreground py-12">
                <RefreshCcw className="h-8 w-8 animate-spin text-primary" />
                <p className="text-sm">Analyzing intent and routing...</p>
              </div>
            ) : triageMutation.isSuccess && triageMutation.data ? (
              <div className="space-y-5 animate-in slide-in-from-right-4 duration-300">
                {/* Department + urgency */}
                <div className="bg-primary/5 border border-primary/20 rounded-xl p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-mono font-bold text-2xl text-primary">
                        {triageMutation.data.departmentCode}
                      </div>
                      <div className="text-sm font-medium text-foreground mt-0.5">
                        {triageMutation.data.departmentName}
                      </div>
                    </div>
                    <Badge className={`${urgencyMeta.bg} shrink-0 px-2.5 py-1 text-xs font-bold`}>
                      U{urgency} — {urgencyMeta.label}
                    </Badge>
                  </div>
                </div>

                {/* AI Summary */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">AI Summary</p>
                  <p className="font-medium leading-relaxed text-foreground">{triageMutation.data.aiSummary}</p>
                </div>

                {/* AI Reply */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">AI Reply to Citizen</p>
                  <div className="bg-muted rounded-lg px-3 py-2.5 text-sm italic leading-relaxed text-foreground/80 border-l-2 border-primary/30">
                    {triageMutation.data.reply}
                  </div>
                </div>

                {/* View ticket */}
                {triageMutation.data.ticketId && (
                  <div className="pt-2 border-t">
                    <Button variant="outline" asChild className="w-full gap-2">
                      <Link href={`/tickets/${triageMutation.data.ticketId}`}>
                        <Ticket className="h-4 w-4 text-primary" />
                        View Ticket #{triageMutation.data.ticketId}
                      </Link>
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-muted-foreground py-12">
                <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                  <Send className="h-7 w-7 opacity-30" />
                </div>
                <p className="text-sm font-medium">Submit a query to see results</p>
                <p className="text-xs opacity-60 mt-1">AI will route it to the right department</p>
              </div>
            )}
          </CardContent>
          {triageMutation.isSuccess && (
            <CardFooter className="border-t pt-4">
              <Button variant="secondary" className="w-full gap-2" onClick={resetForm}>
                <RefreshCcw className="h-4 w-4" /> Triage Another Query
              </Button>
            </CardFooter>
          )}
        </Card>
      </div>
    </div>
  );
}
