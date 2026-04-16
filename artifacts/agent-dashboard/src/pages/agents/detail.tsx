import { useGetAgent, useListAgentExecutions, useRunAgent, getListAgentExecutionsQueryKey, getGetAgentQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLocation, useParams } from "wouter";
import { ArrowLeft, Play, Settings, History, Terminal } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { formatDistanceToNow } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

export default function AgentDetail() {
  const { id } = useParams<{ id: string }>();
  const agentId = parseInt(id);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: agent, isLoading: agentLoading } = useGetAgent(agentId);
  const { data: executions, isLoading: executionsLoading } = useListAgentExecutions(agentId);
  const runAgent = useRunAgent();

  const [runInput, setRunInput] = useState("");
  const [isRunModalOpen, setIsRunModalOpen] = useState(false);

  const handleRun = async () => {
    if (!runInput.trim()) return;
    try {
      const execution = await runAgent.mutateAsync({ id: agentId, data: { input: runInput } });
      queryClient.invalidateQueries({ queryKey: getGetAgentQueryKey(agentId) });
      queryClient.invalidateQueries({ queryKey: getListAgentExecutionsQueryKey(agentId) });
      setIsRunModalOpen(false);
      setRunInput("");
      toast({
        title: "Execution started",
        description: "Agent is now running the task.",
      });
      setLocation(`/executions/${execution.id}`);
    } catch (error) {
      toast({
        title: "Failed to start",
        description: "There was an error starting the agent.",
        variant: "destructive",
      });
    }
  };

  if (agentLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-1/3" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!agent) {
    return <div className="p-8 text-center text-muted-foreground">Agent not found</div>;
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setLocation("/agents")}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{agent.name}</h1>
            <div className="flex items-center gap-2 mt-1">
              <StatusBadge status={agent.status} />
              <span className="text-sm text-muted-foreground">
                Updated {formatDistanceToNow(new Date(agent.updatedAt), { addSuffix: true })}
              </span>
            </div>
          </div>
        </div>

        <Dialog open={isRunModalOpen} onOpenChange={setIsRunModalOpen}>
          <DialogTrigger asChild>
            <Button size="lg" className="shadow-lg shadow-primary/20">
              <Play className="w-5 h-5 mr-2" />
              Run Now
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Run Agent: {agent.name}</DialogTitle>
              <DialogDescription>
                Provide an input or task for the agent to execute based on its goal.
              </DialogDescription>
            </DialogHeader>
            <div className="py-4">
              <Textarea
                placeholder="E.g. Analyze the latest market trends for electric vehicles..."
                className="min-h-[120px] font-mono text-sm"
                value={runInput}
                onChange={(e) => setRunInput(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsRunModalOpen(false)}>Cancel</Button>
              <Button onClick={handleRun} disabled={runAgent.isPending || !runInput.trim()}>
                {runAgent.isPending ? "Starting..." : "Start Execution"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Settings className="w-5 h-5 text-primary" />
                Configuration
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-2">Goal</h3>
                <div className="bg-secondary/50 rounded-md p-4 font-mono text-sm text-foreground">
                  {agent.goal}
                </div>
              </div>
              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-2">Tools</h3>
                <div className="flex flex-wrap gap-2">
                  {agent.tools.map((tool) => (
                    <span key={tool} className="px-2.5 py-1 rounded-md bg-primary/10 text-primary text-xs font-mono font-medium border border-primary/20">
                      {tool}
                    </span>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-secondary/30 rounded-md p-4 border border-border">
                  <div className="text-sm text-muted-foreground mb-1">Max Iterations</div>
                  <div className="text-2xl font-bold font-mono">{agent.maxIterations}</div>
                </div>
                <div className="bg-secondary/30 rounded-md p-4 border border-border">
                  <div className="text-sm text-muted-foreground mb-1">Max Budget</div>
                  <div className="text-2xl font-bold font-mono">${agent.maxBudget.toFixed(2)}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="h-[calc(100vh-200px)] flex flex-col">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2 text-lg">
                <History className="w-5 h-5 text-primary" />
                Run History
              </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 overflow-y-auto px-2 pb-6">
              {executionsLoading ? (
                <div className="space-y-4 px-4">
                  {[1, 2, 3].map(i => <Skeleton key={i} className="h-20 w-full" />)}
                </div>
              ) : executions?.length ? (
                <div className="space-y-3 px-4">
                  {executions.map((execution) => (
                    <div 
                      key={execution.id} 
                      className="p-3 rounded-lg border border-border bg-card hover:bg-secondary/50 transition-colors cursor-pointer"
                      onClick={() => setLocation(`/executions/${execution.id}`)}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <StatusBadge status={execution.status} />
                        <span className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(execution.createdAt), { addSuffix: true })}
                        </span>
                      </div>
                      <div className="text-sm font-mono line-clamp-2 text-foreground">
                        {execution.input}
                      </div>
                      <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <Terminal className="w-3 h-3" />
                          {execution.iterations} iters
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center p-6">
                  <History className="w-8 h-8 text-muted-foreground mb-3 opacity-50" />
                  <p className="text-sm text-muted-foreground">No executions yet.</p>
                  <p className="text-xs text-muted-foreground mt-1">Run the agent to see history here.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
