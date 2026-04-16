import { useCreateAgent, useListTools, type Tool } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import {
  Bot, Save, ArrowLeft, Zap, Search, FileText, Code2, BarChart3,
  Rocket, TrendingUp, ShoppingBag, Globe, Brain, ChevronRight,
  Sparkles, Target, Shield, Cpu
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const TOOL_CATEGORIES: Record<string, { icon: React.ReactNode; color: string; bg: string }> = {
  Research: { icon: <Search className="w-3.5 h-3.5" />, color: "text-blue-400", bg: "bg-blue-500/10 border-blue-500/20" },
  Analysis: { icon: <BarChart3 className="w-3.5 h-3.5" />, color: "text-purple-400", bg: "bg-purple-500/10 border-purple-500/20" },
  Content: { icon: <FileText className="w-3.5 h-3.5" />, color: "text-green-400", bg: "bg-green-500/10 border-green-500/20" },
  Development: { icon: <Code2 className="w-3.5 h-3.5" />, color: "text-orange-400", bg: "bg-orange-500/10 border-orange-500/20" },
  Commerce: { icon: <ShoppingBag className="w-3.5 h-3.5" />, color: "text-cyan-400", bg: "bg-cyan-500/10 border-cyan-500/20" },
};

const TEMPLATES = [
  {
    icon: <Search className="w-5 h-5" />,
    label: "Research Scout",
    description: "Deep research & intelligence gathering",
    color: "text-blue-400",
    borderColor: "border-blue-500/30",
    bgColor: "hover:bg-blue-500/5",
    name: "Research Scout",
    goal: "You are an elite research analyst. Deeply research any topic, gather comprehensive information from multiple angles, and synthesize findings into clear actionable intelligence with specific facts and sources.",
    tools: ["web_search", "analyze_data", "summarize"],
    maxIterations: 8,
    maxBudget: 1.50,
  },
  {
    icon: <FileText className="w-5 h-5" />,
    label: "Content Writer",
    description: "Publication-ready content at scale",
    color: "text-green-400",
    borderColor: "border-green-500/30",
    bgColor: "hover:bg-green-500/5",
    name: "Content Writer Pro",
    goal: "You are a world-class content strategist and writer. Produce publication-ready content — blog posts, articles, social media, email sequences, ad copy. Research first, then craft compelling SEO-aware content with strong hooks.",
    tools: ["write_content", "web_search", "summarize"],
    maxIterations: 8,
    maxBudget: 1.50,
  },
  {
    icon: <Code2 className="w-5 h-5" />,
    label: "Code Doctor",
    description: "Debug, fix & build applications",
    color: "text-orange-400",
    borderColor: "border-orange-500/30",
    bgColor: "hover:bg-orange-500/5",
    name: "Code Doctor",
    goal: "You are an expert software engineer and debugger. Analyze any code, find ALL bugs and vulnerabilities, fix every issue with clean production-quality code, and build complete working applications with proper error handling.",
    tools: ["fix_code", "analyze_data", "build_app"],
    maxIterations: 10,
    maxBudget: 2.00,
  },
  {
    icon: <BarChart3 className="w-5 h-5" />,
    label: "Market Analyst",
    description: "Competitive intelligence & strategy",
    color: "text-purple-400",
    borderColor: "border-purple-500/30",
    bgColor: "hover:bg-purple-500/5",
    name: "Market Analyst",
    goal: "You are a senior market research analyst. Research any market, industry, or product. Identify opportunities, threats, key players, market size, and growth trends. Build comprehensive reports with strategic recommendations.",
    tools: ["web_search", "analyze_data", "generate_report"],
    maxIterations: 10,
    maxBudget: 2.00,
  },
  {
    icon: <Rocket className="w-5 h-5" />,
    label: "App Builder",
    description: "Full-stack app creation end-to-end",
    color: "text-yellow-400",
    borderColor: "border-yellow-500/30",
    bgColor: "hover:bg-yellow-500/5",
    name: "App Builder",
    goal: "You are a full-stack developer who builds complete, beautiful, production-ready web applications. Given a concept, plan the architecture, build all components, handle edge cases, and deliver fully working deployable code.",
    tools: ["build_app", "fix_code", "write_content"],
    maxIterations: 12,
    maxBudget: 3.00,
  },
  {
    icon: <ShoppingBag className="w-5 h-5" />,
    label: "Digital Products",
    description: "Research, create & package products",
    color: "text-cyan-400",
    borderColor: "border-cyan-500/30",
    bgColor: "hover:bg-cyan-500/5",
    name: "Digital Product Factory",
    goal: "You are a digital product entrepreneur. Research the hottest product opportunities in any niche, identify the best revenue potential, then create a complete ready-to-sell digital product with full content and download link.",
    tools: ["digital_product_creator", "web_search", "write_content"],
    maxIterations: 10,
    maxBudget: 2.50,
  },
];

const formSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  goal: z.string().min(10, "Goal must be at least 10 characters").max(2000),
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
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "", goal: "", tools: [], maxIterations: 10, maxBudget: 1.00 },
  });

  const applyTemplate = (tpl: typeof TEMPLATES[0]) => {
    setSelectedTemplate(tpl.label);
    form.setValue("name", tpl.name);
    form.setValue("goal", tpl.goal);
    form.setValue("tools", tpl.tools);
    form.setValue("maxIterations", tpl.maxIterations);
    form.setValue("maxBudget", tpl.maxBudget);
    setTimeout(() => document.getElementById("agent-name")?.scrollIntoView({ behavior: "smooth", block: "center" }), 100);
  };

  const onSubmit = async (data: FormValues) => {
    try {
      const agent = await createAgent.mutateAsync({ data });
      toast({ title: "Agent deployed", description: `${data.name} is ready to run.` });
      setLocation(`/agents/${agent.id}`);
    } catch {
      toast({ title: "Deployment failed", description: "Could not create agent. Try again.", variant: "destructive" });
    }
  };

  const watchedTools = form.watch("tools");
  const watchedIterations = form.watch("maxIterations");
  const watchedBudget = form.watch("maxBudget");

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">

      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => setLocation("/agents")}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Deploy Agent</h1>
          <p className="text-muted-foreground mt-0.5">Configure and launch a new autonomous agent</p>
        </div>
      </div>

      {/* Quick-start templates */}
      <Card className="border-primary/10 bg-card/50">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            Quick-Start Templates
          </CardTitle>
          <CardDescription>Pick a template to pre-fill the form, or configure from scratch below</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {TEMPLATES.map(tpl => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => applyTemplate(tpl)}
                className={cn(
                  "flex flex-col items-start gap-2 p-3 rounded-lg border text-left transition-all duration-150",
                  "border-border/50 hover:border-primary/40",
                  tpl.bgColor,
                  selectedTemplate === tpl.label
                    ? `${tpl.borderColor} bg-primary/5 ring-1 ring-primary/30`
                    : ""
                )}
              >
                <div className={cn("p-1.5 rounded-md bg-background/60", tpl.color)}>{tpl.icon}</div>
                <div>
                  <div className={cn("text-xs font-semibold", tpl.color)}>{tpl.label}</div>
                  <div className="text-xs text-muted-foreground mt-0.5 leading-tight">{tpl.description}</div>
                </div>
                {selectedTemplate === tpl.label && (
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0">Applied</Badge>
                )}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">

          {/* Identity */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Bot className="w-4 h-4 text-primary" />
                Identity & Mission
              </CardTitle>
              <CardDescription>Define who this agent is and what it should accomplish</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem id="agent-name">
                    <FormLabel>Agent Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. Research Analyst, Market Scout..."
                        className="font-medium"
                        {...field}
                      />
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
                    <FormLabel className="flex items-center gap-2">
                      <Brain className="w-3.5 h-3.5 text-muted-foreground" />
                      System Prompt / Goal
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="You are an expert at... Your goal is to... You should always..."
                        className="min-h-[140px] font-mono text-sm resize-none"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription className="flex items-center justify-between">
                      <span>The core instruction guiding the agent's behavior and decision-making.</span>
                      <span className={cn(
                        "text-xs font-mono ml-2 shrink-0",
                        field.value.length > 1800 ? "text-destructive" : "text-muted-foreground"
                      )}>
                        {field.value.length}/2000
                      </span>
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Capabilities */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Cpu className="w-4 h-4 text-primary" />
                Capabilities
                {watchedTools.length > 0 && (
                  <Badge variant="secondary" className="ml-auto font-mono">
                    {watchedTools.length} selected
                  </Badge>
                )}
              </CardTitle>
              <CardDescription>Choose the tools this agent can invoke during execution</CardDescription>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="tools"
                render={() => (
                  <FormItem>
                    {toolsLoading ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {[1,2,3,4].map(i => (
                          <div key={i} className="h-20 rounded-lg bg-muted/40 animate-pulse" />
                        ))}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {(tools ?? []).map((tool: Tool) => {
                          const catStyle = TOOL_CATEGORIES[tool.category ?? ""] ?? TOOL_CATEGORIES.Research;
                          const isChecked = watchedTools.includes(tool.name);
                          return (
                            <FormField
                              key={tool.name}
                              control={form.control}
                              name="tools"
                              render={({ field }) => (
                                <FormItem
                                  className={cn(
                                    "flex flex-row items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-all duration-150",
                                    isChecked
                                      ? `${catStyle.bg} border-current`
                                      : "border-border/50 hover:border-border hover:bg-muted/30"
                                  )}
                                  onClick={() => {
                                    const cur = field.value ?? [];
                                    field.onChange(isChecked
                                      ? cur.filter(v => v !== tool.name)
                                      : [...cur, tool.name]
                                    );
                                  }}
                                >
                                  <FormControl>
                                    <Checkbox
                                      checked={isChecked}
                                      onCheckedChange={(checked) => {
                                        const cur = field.value ?? [];
                                        field.onChange(checked
                                          ? [...cur, tool.name]
                                          : cur.filter(v => v !== tool.name)
                                        );
                                      }}
                                      onClick={e => e.stopPropagation()}
                                      className="mt-0.5"
                                    />
                                  </FormControl>
                                  <div className="space-y-1 leading-none flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                      <FormLabel className={cn("font-medium cursor-pointer text-sm", isChecked ? catStyle.color : "")}>
                                        {tool.name.replace(/_/g, " ").replace(/\b\w/g, (l: string) => l.toUpperCase())}
                                      </FormLabel>
                                      <span className={cn("flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded border font-mono shrink-0", catStyle.bg, catStyle.color)}>
                                        {catStyle.icon}
                                        {tool.category}
                                      </span>
                                    </div>
                                    <FormDescription className="text-xs leading-snug line-clamp-2">
                                      {tool.description}
                                    </FormDescription>
                                  </div>
                                </FormItem>
                              )}
                            />
                          );
                        })}
                      </div>
                    )}
                    <FormMessage className="mt-3" />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Constraints */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Shield className="w-4 h-4 text-primary" />
                Runtime Constraints
              </CardTitle>
              <CardDescription>Set execution limits to control cost and prevent runaway loops</CardDescription>
            </CardHeader>
            <CardContent className="space-y-8">
              <FormField
                control={form.control}
                name="maxIterations"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center justify-between mb-3">
                      <FormLabel className="flex items-center gap-2">
                        <Zap className="w-3.5 h-3.5 text-yellow-500" />
                        Max Iterations
                      </FormLabel>
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-24 bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-yellow-500 rounded-full transition-all"
                            style={{ width: `${(field.value / 20) * 100}%` }}
                          />
                        </div>
                        <span className="text-primary font-mono font-bold text-sm w-8 text-right">
                          {field.value}
                        </span>
                      </div>
                    </div>
                    <FormControl>
                      <Slider
                        min={1} max={20} step={1}
                        value={[field.value]}
                        onValueChange={v => field.onChange(v[0])}
                      />
                    </FormControl>
                    <div className="flex justify-between mt-2 text-xs text-muted-foreground">
                      <span>Quick (1–4)</span>
                      <span>Standard (5–12)</span>
                      <span>Deep (13–20)</span>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="maxBudget"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center justify-between mb-3">
                      <FormLabel className="flex items-center gap-2">
                        <Target className="w-3.5 h-3.5 text-green-500" />
                        Max Budget
                      </FormLabel>
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-24 bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-green-500 rounded-full transition-all"
                            style={{ width: `${(field.value / 10) * 100}%` }}
                          />
                        </div>
                        <span className="text-primary font-mono font-bold text-sm w-14 text-right">
                          ${field.value.toFixed(2)}
                        </span>
                      </div>
                    </div>
                    <FormControl>
                      <Slider
                        min={0.01} max={10.00} step={0.01}
                        value={[field.value]}
                        onValueChange={v => field.onChange(v[0])}
                      />
                    </FormControl>
                    <div className="flex justify-between mt-2 text-xs text-muted-foreground">
                      <span>$0.01</span>
                      <span>$5.00</span>
                      <span>$10.00</span>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Summary + Deploy */}
          <Card className="bg-primary/3 border-primary/15">
            <CardContent className="pt-5 pb-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-sm font-semibold flex items-center gap-2">
                    <Globe className="w-3.5 h-3.5 text-primary" />
                    Ready to deploy
                  </div>
                  <div className="text-xs text-muted-foreground font-mono space-y-0.5">
                    <div>{watchedTools.length} tool{watchedTools.length !== 1 ? "s" : ""} · {watchedIterations} max iterations · ${watchedBudget.toFixed(2)} budget</div>
                  </div>
                </div>
                <div className="flex gap-3">
                  <Button variant="outline" type="button" onClick={() => setLocation("/agents")}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={createAgent.isPending}
                    className="min-w-[140px] gap-2"
                  >
                    {createAgent.isPending ? (
                      <span className="flex items-center gap-2">
                        <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Deploying...
                      </span>
                    ) : (
                      <>
                        <Rocket className="w-4 h-4" />
                        Deploy Agent
                        <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </form>
      </Form>
    </div>
  );
}
