import { useGetExecution, useListExecutionLogs, useStopExecution, getGetExecutionQueryKey, getListExecutionLogsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLocation, useParams } from "wouter";
import { ArrowLeft, Square, Terminal, BrainCircuit, Wrench, Lightbulb, CheckCircle2, AlertCircle } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

export default function ExecutionDetail() {
  const { id } = useParams<{ id: string }>();
  const executionId = parseInt(id);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const logsEndRef = useRef<HTMLDivElement>(null);

  const { data: execution, isLoading: executionLoading } = useGetExecution(executionId);
  const { data: logs, isLoading: logsLoading } = useListExecutionLogs(executionId);
  const stopExecution = useStopExecution();

  const isRunning = execution?.status === "running" || execution?.status === "queued";

  // Polling mechanism
  useEffect(() => {
    if (!isRunning) return;

    const intervalId = setInterval(() => {
      queryClient.invalidateQueries({ queryKey: getGetExecutionQueryKey(executionId) });
      queryClient.invalidateQueries({ queryKey: getListExecutionLogsQueryKey(executionId) });
    }, 2000);

    return () => clearInterval(intervalId);
  }, [isRunning, executionId, queryClient]);

  // Auto-scroll logs
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const handleStop = async () => {
    try {
      await stopExecution.mutateAsync({ id: executionId });
      queryClient.invalidateQueries({ queryKey: getGetExecutionQueryKey(executionId) });
      toast({
        title: "Execution stopped",
        description: "The agent execution has been forcefully terminated.",
      });
    } catch (error) {
      toast({
        title: "Failed to stop",
        description: "There was an error stopping the execution.",
        variant: "destructive",
      });
    }
  };

  const getLogIcon = (type: string) => {
    switch (type) {
      case "plan": return <BrainCircuit className="w-4 h-4 text-blue-400" />;
      case "tool_call": return <Wrench className="w-4 h-4 text-purple-400" />;
      case "tool_result": return <Terminal className="w-4 h-4 text-green-400" />;
      case "reflection": return <Lightbulb className="w-4 h-4 text-yellow-400" />;
      case "complete": return <CheckCircle2 className="w-4 h-4 text-primary" />;
      case "error": return <AlertCircle className="w-4 h-4 text-destructive" />;
      default: return <Terminal className="w-4 h-4 text-muted-foreground" />;
    }
  };

  const getLogColor = (type: string) => {
    switch (type) {
      case "plan": return "border-blue-500/20 bg-blue-500/5";
      case "tool_call": return "border-purple-500/20 bg-purple-500/5";
      case "tool_result": return "border-green-500/20 bg-green-500/5";
      case "reflection": return "border-yellow-500/20 bg-yellow-500/5";
      case "complete": return "border-primary/20 bg-primary/5";
      case "error": return "border-destructive/20 bg-destructive/5";
      default: return "border-border bg-secondary/20";
    }
  };

  if (executionLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-[500px] w-full" />
      </div>
    );
  }

  if (!execution) {
    return <div className="p-8 text-center text-muted-foreground">Execution not found</div>;
  }

  return (
    <div className="h-[calc(100vh-2rem)] flex flex-col max-w-6xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 shrink-0">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setLocation(`/agents/${execution.agentId}`)}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight">Execution #{execution.id}</h1>
              <StatusBadge status={execution.status} />
            </div>
            <div className="text-sm text-muted-foreground mt-1 flex items-center gap-4">
              <span>{format(new Date(execution.createdAt), "MMM d, HH:mm:ss")}</span>
              <span>{execution.iterations} Iterations</span>
            </div>
          </div>
        </div>

        {isRunning && (
          <Button variant="destructive" onClick={handleStop} disabled={stopExecution.isPending}>
            <Square className="w-4 h-4 mr-2 fill-current" />
            Kill Switch
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 flex-1 min-h-0">
        <Card className="flex flex-col h-full overflow-hidden border-primary/20 shadow-lg shadow-primary/5">
          <CardHeader className="shrink-0 bg-secondary/30 border-b border-border py-4">
            <div className="flex items-start gap-4">
              <div className="p-2 rounded-md bg-background border border-border shrink-0">
                <Terminal className="w-5 h-5 text-primary" />
              </div>
              <div>
                <div className="text-sm font-medium text-muted-foreground mb-1">Input Task</div>
                <div className="font-mono text-sm text-foreground">{execution.input}</div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex-1 overflow-y-auto p-0 bg-[#0a0a0a]">
            {logsLoading && !logs?.length ? (
              <div className="p-6 space-y-4">
                {[1, 2, 3].map(i => <Skeleton key={i} className="h-16 w-full opacity-20" />)}
              </div>
            ) : (
              <div className="p-6 space-y-4 font-mono text-sm">
                {logs?.map((log) => (
                  <div 
                    key={log.id} 
                    className={`p-4 rounded-lg border ${getLogColor(log.type)} transition-colors`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        {getLogIcon(log.type)}
                        <span className="font-bold uppercase tracking-wider text-xs opacity-80">
                          {log.type.replace('_', ' ')}
                        </span>
                        <span className="text-xs opacity-50 px-2 border-l border-current/20">Iter {log.iteration}</span>
                      </div>
                      <span className="text-xs opacity-40">{format(new Date(log.createdAt), "HH:mm:ss.SSS")}</span>
                    </div>
                    
                    {log.tool && (
                      <div className="mb-2 text-xs font-medium text-purple-400">
                        Tool: {log.tool}
                      </div>
                    )}
                    
                    {log.input && (
                      <div className="mt-2 pl-4 border-l-2 border-current/20 opacity-80 whitespace-pre-wrap break-words">
                        {log.input}
                      </div>
                    )}
                    
                    {log.output && (
                      <div className="mt-2 pl-4 border-l-2 border-current/20 whitespace-pre-wrap break-words text-foreground">
                        {log.output}
                      </div>
                    )}
                  </div>
                ))}
                
                {isRunning && (
                  <div className="flex items-center gap-3 p-4 text-muted-foreground/60 animate-pulse">
                    <div className="w-2 h-2 rounded-full bg-primary" />
                    <span>Agent is thinking...</span>
                  </div>
                )}
                
                {execution.status === "completed" && execution.result && (
                  <div className="p-6 rounded-lg border border-primary/30 bg-primary/10 mt-8">
                    <div className="flex items-center gap-2 mb-4">
                      <CheckCircle2 className="w-5 h-5 text-primary" />
                      <span className="font-bold text-lg text-primary">Final Result</span>
                    </div>
                    <div className="whitespace-pre-wrap break-words text-foreground text-base">
                      {execution.result}
                    </div>
                  </div>
                )}

                <div ref={logsEndRef} />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
