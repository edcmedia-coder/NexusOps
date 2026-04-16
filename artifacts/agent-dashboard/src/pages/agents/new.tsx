import { useCreateAgent, useListTools } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { Bot, Save, ArrowLeft } from "lucide-react";

const formSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  goal: z.string().min(1, "Goal is required").max(1000),
  tools: z.array(z.string()).min(1, "Select at least one tool"),
  maxIterations: z.number().min(1).max(20),
  maxBudget: z.number().min(0.01).max(10.00),
});

type FormValues = z.infer<typeof formSchema>;

export default function AgentNew() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const createAgent = useCreateAgent();
  const { data: tools, isLoading: toolsLoading } = useListTools();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      goal: "",
      tools: [],
      maxIterations: 10,
      maxBudget: 1.00,
    },
  });

  const onSubmit = async (data: FormValues) => {
    try {
      const agent = await createAgent.mutateAsync({ data });
      toast({
        title: "Agent created",
        description: "Your new autonomous agent is ready.",
      });
      setLocation(`/agents/${agent.id}`);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create agent. Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => setLocation("/agents")}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Create Agent</h1>
          <p className="text-muted-foreground mt-1">Configure a new autonomous agent</p>
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bot className="w-5 h-5 text-primary" />
                Identity & Goal
              </CardTitle>
              <CardDescription>Define who this agent is and what it should accomplish</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Agent Name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. Research Assistant" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="goal"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>System Prompt / Goal</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="You are a helpful research assistant. Your goal is to..."
                        className="min-h-[120px] font-mono text-sm"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      The core instruction that guides the agent's behavior.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Capabilities</CardTitle>
              <CardDescription>Select the tools this agent can use</CardDescription>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="tools"
                render={() => (
                  <FormItem>
                    <div className="mb-4">
                      <FormLabel className="text-base">Available Tools</FormLabel>
                    </div>
                    {toolsLoading ? (
                      <div className="text-sm text-muted-foreground">Loading tools...</div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {tools?.map((tool) => (
                          <FormField
                            key={tool.name}
                            control={form.control}
                            name="tools"
                            render={({ field }) => {
                              return (
                                <FormItem
                                  key={tool.name}
                                  className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4 hover:bg-secondary/50 transition-colors"
                                >
                                  <FormControl>
                                    <Checkbox
                                      checked={field.value?.includes(tool.name)}
                                      onCheckedChange={(checked) => {
                                        return checked
                                          ? field.onChange([...field.value, tool.name])
                                          : field.onChange(
                                              field.value?.filter(
                                                (value) => value !== tool.name
                                              )
                                            )
                                      }}
                                    />
                                  </FormControl>
                                  <div className="space-y-1 leading-none">
                                    <FormLabel className="font-medium cursor-pointer">
                                      {tool.name}
                                    </FormLabel>
                                    <FormDescription className="text-xs">
                                      {tool.description}
                                    </FormDescription>
                                  </div>
                                </FormItem>
                              )
                            }}
                          />
                        ))}
                      </div>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Constraints</CardTitle>
              <CardDescription>Set limits to prevent runaway executions</CardDescription>
            </CardHeader>
            <CardContent className="space-y-8">
              <FormField
                control={form.control}
                name="maxIterations"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex justify-between">
                      <span>Max Iterations</span>
                      <span className="text-primary font-mono">{field.value}</span>
                    </FormLabel>
                    <FormControl>
                      <Slider
                        min={1}
                        max={20}
                        step={1}
                        value={[field.value]}
                        onValueChange={(vals) => field.onChange(vals[0])}
                        className="py-4"
                      />
                    </FormControl>
                    <FormDescription>
                      Maximum number of plan-act-reflect cycles per run.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="maxBudget"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex justify-between">
                      <span>Max Budget ($)</span>
                      <span className="text-primary font-mono">${field.value.toFixed(2)}</span>
                    </FormLabel>
                    <FormControl>
                      <Slider
                        min={0.01}
                        max={10.00}
                        step={0.01}
                        value={[field.value]}
                        onValueChange={(vals) => field.onChange(vals[0])}
                        className="py-4"
                      />
                    </FormControl>
                    <FormDescription>
                      Maximum spend limit per execution.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <div className="flex justify-end gap-4">
            <Button variant="outline" type="button" onClick={() => setLocation("/agents")}>
              Cancel
            </Button>
            <Button type="submit" disabled={createAgent.isPending} className="min-w-[120px]">
              {createAgent.isPending ? "Saving..." : <><Save className="w-4 h-4 mr-2" /> Save Agent</>}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
