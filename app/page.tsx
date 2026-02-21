'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { FiMic, FiMicOff, FiSquare, FiClock, FiBookOpen, FiGlobe, FiBriefcase, FiCoffee, FiMonitor, FiMessageCircle, FiChevronRight, FiX, FiCheck, FiAlertCircle, FiArrowLeft, FiPlay, FiTrendingUp, FiAward, FiZap, FiTrash2 } from 'react-icons/fi'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Progress } from '@/components/ui/progress'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'

// --- Types ---

interface Correction {
  id: string
  original: string
  corrected: string
  category: 'grammar' | 'pronunciation' | 'vocabulary' | 'fluency'
  explanation: string
  timestamp: number
}

interface TranscriptEntry {
  id: string
  role: 'user' | 'agent'
  text: string
  timestamp: number
}

interface SessionSummary {
  totalCorrections: number
  grammarErrors: number
  pronunciationErrors: number
  vocabularyErrors: number
  fluencyErrors: number
  strengths: string
  areasToImprove: string
}

interface Session {
  id: string
  topic: string
  difficulty: string
  date: string
  duration: number
  corrections: Correction[]
  transcript: TranscriptEntry[]
  summary: SessionSummary
}

type AppScreen = 'topics' | 'conversation' | 'summary' | 'history'
type Difficulty = 'beginner' | 'intermediate' | 'advanced'
type VoiceStatus = 'idle' | 'connecting' | 'listening' | 'speaking' | 'correcting' | 'error'

const AGENT_ID = '699a112ca28f723dc0af0b7b'

const TOPICS = [
  { id: 'travel', name: 'Travel', description: 'Discuss trips, destinations, and travel experiences', icon: FiGlobe },
  { id: 'job-interview', name: 'Job Interview', description: 'Practice answering common interview questions', icon: FiBriefcase },
  { id: 'daily-life', name: 'Daily Life', description: 'Talk about routines, hobbies, and everyday activities', icon: FiCoffee },
  { id: 'technology', name: 'Technology', description: 'Explore tech trends, gadgets, and digital culture', icon: FiMonitor },
  { id: 'food-culture', name: 'Food & Culture', description: 'Share stories about food, traditions, and customs', icon: FiBookOpen },
  { id: 'free-talk', name: 'Free Talk', description: 'Open conversation on any topic you choose', icon: FiMessageCircle },
]

const SAMPLE_CORRECTIONS: Correction[] = [
  { id: 's1', original: 'I goed to the store yesterday', corrected: 'I went to the store yesterday', category: 'grammar', explanation: '"Go" is an irregular verb. The past tense is "went", not "goed".', timestamp: Date.now() - 120000 },
  { id: 's2', original: 'He don\'t like coffee', corrected: 'He doesn\'t like coffee', category: 'grammar', explanation: 'With third person singular subjects (he/she/it), use "doesn\'t" instead of "don\'t".', timestamp: Date.now() - 90000 },
  { id: 's3', original: 'I am agree with you', corrected: 'I agree with you', category: 'vocabulary', explanation: '"Agree" is already a verb. You don\'t need "am" before it. "I am in agreement" would be an alternative.', timestamp: Date.now() - 60000 },
  { id: 's4', original: 'The weather is very... um... nice today', corrected: 'The weather is quite pleasant today', category: 'fluency', explanation: 'Try to avoid filler words like "um". You can practice pausing silently while thinking of the right word.', timestamp: Date.now() - 30000 },
]

const SAMPLE_TRANSCRIPT: TranscriptEntry[] = [
  { id: 't1', role: 'agent', text: 'Hello! Welcome to your English practice session. Today we\'re talking about travel. Have you traveled anywhere interesting recently?', timestamp: Date.now() - 180000 },
  { id: 't2', role: 'user', text: 'Yes, I goed to Japan last month. It was amazing experience.', timestamp: Date.now() - 150000 },
  { id: 't3', role: 'agent', text: 'Quick correction -- you said "I goed," but the correct form is "I went." "Go" is an irregular verb. Also, it would be "an amazing experience" since "amazing" starts with a vowel sound. Now, what did you enjoy most about Japan?', timestamp: Date.now() - 120000 },
  { id: 't4', role: 'user', text: 'I really liked the food. He don\'t like sushi but I love it.', timestamp: Date.now() - 90000 },
  { id: 't5', role: 'agent', text: 'Great topic! Just a small note -- with "he," use "doesn\'t" instead of "don\'t." So it would be "He doesn\'t like sushi." What was your favorite dish?', timestamp: Date.now() - 60000 },
]

const SAMPLE_SESSIONS: Session[] = [
  {
    id: 'sess-1',
    topic: 'Travel',
    difficulty: 'intermediate',
    date: new Date(Date.now() - 86400000 * 2).toISOString(),
    duration: 420,
    corrections: SAMPLE_CORRECTIONS,
    transcript: SAMPLE_TRANSCRIPT,
    summary: { totalCorrections: 4, grammarErrors: 2, pronunciationErrors: 0, vocabularyErrors: 1, fluencyErrors: 1, strengths: 'Good vocabulary range and willingness to express complex ideas. Natural conversation flow with engaging responses.', areasToImprove: 'Focus on irregular verb forms and subject-verb agreement with third person singular.' },
  },
  {
    id: 'sess-2',
    topic: 'Job Interview',
    difficulty: 'advanced',
    date: new Date(Date.now() - 86400000 * 5).toISOString(),
    duration: 600,
    corrections: SAMPLE_CORRECTIONS.slice(0, 2),
    transcript: SAMPLE_TRANSCRIPT.slice(0, 3),
    summary: { totalCorrections: 2, grammarErrors: 2, pronunciationErrors: 0, vocabularyErrors: 0, fluencyErrors: 0, strengths: 'Excellent professional vocabulary and confident delivery. Well-structured responses to behavioral questions.', areasToImprove: 'Continue practicing irregular verb forms in past tense narratives.' },
  },
]

// --- Utility Functions ---

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return dateStr
  }
}

function getCategoryColor(category: string): string {
  switch (category) {
    case 'grammar': return 'bg-primary text-primary-foreground'
    case 'pronunciation': return 'bg-[hsl(220,70%,45%)] text-white'
    case 'vocabulary': return 'bg-[hsl(0,80%,45%)] text-white'
    case 'fluency': return 'bg-muted-foreground text-white'
    default: return 'bg-muted text-muted-foreground'
  }
}

function parseCorrection(text: string): Correction | null {
  const patterns = [
    /(?:correction|note)[:\s\-]*(?:you said\s*)?["']([^"']+)["'][,\s]*(?:but\s+)?(?:the correct form is\s*|it should be\s*|use\s*)["']([^"']+)["'][.\s]*(?:because\s+|since\s+)?(.+)?/i,
    /(?:you said\s*)["']([^"']+)["'][,\s]*(?:but\s+)?(?:it should be|the correct form is|use)\s+["']([^"']+)["'][.\s]*(.+)?/i,
    /["']([^"']+)["']\s*(?:should be|is incorrect[,.\s]*(?:use|say))\s*["']([^"']+)["'][.\s]*(.+)?/i,
  ]

  for (const pattern of patterns) {
    const match = text.match(pattern)
    if (match) {
      const explanation = match[3]?.trim() || 'Review this correction for improvement.'
      let category: Correction['category'] = 'grammar'
      const lower = explanation.toLowerCase() + ' ' + text.toLowerCase()
      if (lower.includes('pronunciat') || lower.includes('sound') || lower.includes('stress')) category = 'pronunciation'
      else if (lower.includes('vocabular') || lower.includes('word choice') || lower.includes('meaning')) category = 'vocabulary'
      else if (lower.includes('fluenc') || lower.includes('filler') || lower.includes('pause') || lower.includes('hesitat')) category = 'fluency'

      return {
        id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        original: match[1].trim(),
        corrected: match[2].trim(),
        category,
        explanation,
        timestamp: Date.now(),
      }
    }
  }
  return null
}

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

// --- Error Boundary ---

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2 font-serif">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground text-sm border border-border">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// --- Waveform Visualizer ---

function WaveformVisualizer({ status, audioAnalyser }: { status: VoiceStatus; audioAnalyser: AnalyserNode | null }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animFrameRef = useRef<number>(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const barCount = 40
    const barWidth = 4
    const gap = 3
    const totalWidth = barCount * (barWidth + gap) - gap
    canvas.width = totalWidth + 20
    canvas.height = 120

    let dataArray: Uint8Array | null = null
    if (audioAnalyser) {
      dataArray = new Uint8Array(audioAnalyser.frequencyBinCount)
    }

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      if (audioAnalyser && dataArray) {
        audioAnalyser.getByteFrequencyData(dataArray)
      }

      for (let i = 0; i < barCount; i++) {
        let barHeight: number

        if (status === 'idle' || status === 'connecting') {
          const time = Date.now() / 1000
          barHeight = 6 + Math.sin(time * 1.5 + i * 0.3) * 4
        } else if (audioAnalyser && dataArray) {
          const index = Math.floor((i / barCount) * (dataArray.length * 0.5))
          barHeight = Math.max(4, (dataArray[index] / 255) * 80)
        } else if (status === 'listening') {
          const time = Date.now() / 800
          barHeight = 10 + Math.sin(time + i * 0.4) * 15 + Math.random() * 5
        } else if (status === 'speaking') {
          const time = Date.now() / 600
          barHeight = 15 + Math.sin(time + i * 0.3) * 25 + Math.cos(time * 1.5 + i * 0.2) * 10
        } else if (status === 'correcting') {
          const time = Date.now() / 500
          barHeight = 12 + Math.sin(time + i * 0.5) * 20
        } else {
          barHeight = 4
        }

        const x = 10 + i * (barWidth + gap)
        const y = (canvas.height - barHeight) / 2

        if (status === 'speaking' || status === 'correcting') {
          ctx.fillStyle = 'hsl(0, 80%, 45%)'
        } else if (status === 'listening') {
          ctx.fillStyle = 'hsl(0, 0%, 8%)'
        } else {
          ctx.fillStyle = 'hsl(0, 0%, 60%)'
        }

        ctx.fillRect(x, y, barWidth, barHeight)
      }

      animFrameRef.current = requestAnimationFrame(draw)
    }

    draw()

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current)
    }
  }, [status, audioAnalyser])

  return (
    <canvas ref={canvasRef} className="w-full max-w-sm h-[120px] mx-auto" />
  )
}

// --- Correction Card ---

function CorrectionCard({ correction, isNew }: { correction: Correction; isNew?: boolean }) {
  return (
    <div className={cn("border border-border bg-card p-4 mb-3 transition-all duration-500", isNew && "border-[hsl(0,80%,45%)]")}>
      <div className="flex items-start justify-between mb-2">
        <Badge className={cn("text-xs uppercase tracking-wider font-medium", getCategoryColor(correction.category))}>
          {correction.category}
        </Badge>
        <span className="text-xs text-muted-foreground">{new Date(correction.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
      </div>
      <div className="space-y-2">
        <div className="flex items-start gap-2">
          <FiX className="w-4 h-4 text-[hsl(0,80%,45%)] mt-0.5 flex-shrink-0" />
          <p className="text-sm line-through text-muted-foreground">{correction.original}</p>
        </div>
        <div className="flex items-start gap-2">
          <FiCheck className="w-4 h-4 text-foreground mt-0.5 flex-shrink-0" />
          <p className="text-sm font-medium">{correction.corrected}</p>
        </div>
        <Separator />
        <p className="text-xs text-muted-foreground leading-relaxed">{correction.explanation}</p>
      </div>
    </div>
  )
}

// --- Topic Card ---

function TopicCard({ topic, selected, onClick }: { topic: typeof TOPICS[0]; selected: boolean; onClick: () => void }) {
  const Icon = topic.icon
  return (
    <button onClick={onClick} className={cn("w-full text-left border p-6 transition-all duration-200 bg-card hover:bg-muted", selected ? "border-foreground ring-1 ring-foreground" : "border-border")}>
      <div className="flex items-start gap-4">
        <div className={cn("w-12 h-12 flex items-center justify-center border", selected ? "border-foreground bg-primary text-primary-foreground" : "border-border bg-muted text-muted-foreground")}>
          <Icon className="w-6 h-6" />
        </div>
        <div className="flex-1">
          <h3 className="font-serif text-lg font-bold tracking-tight">{topic.name}</h3>
          <p className="text-sm text-muted-foreground leading-relaxed mt-1">{topic.description}</p>
        </div>
        {selected && <FiCheck className="w-5 h-5 mt-1" />}
      </div>
    </button>
  )
}

// --- Session History Card ---

function SessionHistoryCard({ session, onClick }: { session: Session; onClick: () => void }) {
  const totalErrors = session.summary?.totalCorrections ?? 0
  return (
    <button onClick={onClick} className="w-full text-left border border-border bg-card p-5 hover:bg-muted transition-all duration-200">
      <div className="flex items-start justify-between mb-3">
        <div>
          <h3 className="font-serif text-base font-bold tracking-tight">{session.topic}</h3>
          <p className="text-xs text-muted-foreground mt-0.5">{formatDate(session.date)}</p>
        </div>
        <Badge variant="outline" className="text-xs uppercase tracking-wider">{session.difficulty}</Badge>
      </div>
      <div className="flex items-center gap-4 text-sm text-muted-foreground">
        <span className="flex items-center gap-1"><FiClock className="w-3.5 h-3.5" /> {formatDuration(session.duration)}</span>
        <span className="flex items-center gap-1"><FiAlertCircle className="w-3.5 h-3.5" /> {totalErrors} corrections</span>
      </div>
      <div className="mt-3 flex gap-2 flex-wrap">
        {(session.summary?.grammarErrors ?? 0) > 0 && <Badge variant="secondary" className="text-xs">Grammar: {session.summary.grammarErrors}</Badge>}
        {(session.summary?.pronunciationErrors ?? 0) > 0 && <Badge variant="secondary" className="text-xs">Pronunciation: {session.summary.pronunciationErrors}</Badge>}
        {(session.summary?.vocabularyErrors ?? 0) > 0 && <Badge variant="secondary" className="text-xs">Vocabulary: {session.summary.vocabularyErrors}</Badge>}
        {(session.summary?.fluencyErrors ?? 0) > 0 && <Badge variant="secondary" className="text-xs">Fluency: {session.summary.fluencyErrors}</Badge>}
      </div>
      <div className="flex justify-end mt-3">
        <FiChevronRight className="w-4 h-4 text-muted-foreground" />
      </div>
    </button>
  )
}

// --- Agent Status ---

function AgentStatusPanel({ status, activeAgentId }: { status: VoiceStatus; activeAgentId: string | null }) {
  return (
    <Card className="border border-border shadow-none">
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <div className={cn("w-2.5 h-2.5 rounded-full", activeAgentId ? "bg-[hsl(0,80%,45%)] animate-pulse" : "bg-muted-foreground")} />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium truncate">English Speaking Coach</p>
            <p className="text-xs text-muted-foreground">{status === 'idle' ? 'Ready' : status === 'connecting' ? 'Connecting...' : status === 'listening' ? 'Listening to you...' : status === 'speaking' ? 'Speaking...' : status === 'correcting' ? 'Providing correction...' : status === 'error' ? 'Error occurred' : 'Idle'}</p>
          </div>
          <Badge variant="outline" className="text-[10px] uppercase tracking-wider">{status}</Badge>
        </div>
      </CardContent>
    </Card>
  )
}

// --- Main Page ---

export default function Page() {
  // --- State ---
  const [screen, setScreen] = useState<AppScreen>('topics')
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null)
  const [difficulty, setDifficulty] = useState<Difficulty>('intermediate')
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>('idle')
  const [corrections, setCorrections] = useState<Correction[]>([])
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([])
  const [sessionTimer, setSessionTimer] = useState(0)
  const [isMuted, setIsMuted] = useState(false)
  const [showCorrections, setShowCorrections] = useState(true)
  const [sessions, setSessions] = useState<Session[]>([])
  const [currentSummary, setCurrentSummary] = useState<SessionSummary | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [sampleMode, setSampleMode] = useState(false)
  const [selectedHistorySession, setSelectedHistorySession] = useState<Session | null>(null)
  const [newCorrectionId, setNewCorrectionId] = useState<string | null>(null)
  const [audioAnalyser, setAudioAnalyser] = useState<AnalyserNode | null>(null)

  // --- Refs ---
  const wsRef = useRef<WebSocket | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const nextPlayTimeRef = useRef(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const isMutedRef = useRef(false)
  const sampleRateRef = useRef(24000)
  const sessionStartRef = useRef<number>(0)
  const correctionsScrollRef = useRef<HTMLDivElement>(null)
  const transcriptScrollRef = useRef<HTMLDivElement>(null)

  // Keep muted ref in sync
  useEffect(() => {
    isMutedRef.current = isMuted
  }, [isMuted])

  // Load sessions from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem('speakeasy_sessions')
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed)) {
          setSessions(parsed)
        }
      }
    } catch {
      // ignore parse errors
    }
  }, [])

  // Save sessions to localStorage
  const saveSessions = useCallback((sessionsToSave: Session[]) => {
    try {
      localStorage.setItem('speakeasy_sessions', JSON.stringify(sessionsToSave))
    } catch {
      // ignore storage errors
    }
  }, [])

  // Timer effect
  useEffect(() => {
    if (voiceStatus === 'listening' || voiceStatus === 'speaking' || voiceStatus === 'correcting') {
      if (!timerRef.current) {
        timerRef.current = setInterval(() => {
          setSessionTimer(prev => prev + 1)
        }, 1000)
      }
    }
    return () => {
      // don't clear timer here; clear only on session end
    }
  }, [voiceStatus])

  // Scroll corrections to bottom on new correction
  useEffect(() => {
    if (correctionsScrollRef.current) {
      correctionsScrollRef.current.scrollTop = correctionsScrollRef.current.scrollHeight
    }
  }, [corrections])

  // Scroll transcript to bottom
  useEffect(() => {
    if (transcriptScrollRef.current) {
      transcriptScrollRef.current.scrollTop = transcriptScrollRef.current.scrollHeight
    }
  }, [transcript])

  // --- Voice Session ---

  const startSession = useCallback(async () => {
    setErrorMessage(null)
    setVoiceStatus('connecting')
    setActiveAgentId(AGENT_ID)
    setCorrections([])
    setTranscript([])
    setSessionTimer(0)
    sessionStartRef.current = Date.now()
    nextPlayTimeRef.current = 0

    try {
      // 1. Start voice session
      const res = await fetch('https://voice-sip.studio.lyzr.ai/session/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId: AGENT_ID }),
      })

      if (!res.ok) {
        throw new Error(`Failed to start session: ${res.status}`)
      }

      const data = await res.json()
      const wsUrl = data?.wsUrl
      const sampleRate = data?.audioConfig?.sampleRate ?? 24000
      sampleRateRef.current = sampleRate

      if (!wsUrl) {
        throw new Error('No WebSocket URL received from server')
      }

      // 2. Connect WebSocket
      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = async () => {
        try {
          // 3. Capture microphone
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
          streamRef.current = stream

          const audioCtx = new AudioContext({ sampleRate })
          audioContextRef.current = audioCtx

          const source = audioCtx.createMediaStreamSource(stream)

          // Create analyser for waveform
          const analyser = audioCtx.createAnalyser()
          analyser.fftSize = 256
          source.connect(analyser)
          setAudioAnalyser(analyser)

          // Use silent gain to avoid mic echo
          const silentGain = audioCtx.createGain()
          silentGain.gain.value = 0
          silentGain.connect(audioCtx.destination)

          const processor = audioCtx.createScriptProcessor(4096, 1, 1)
          source.connect(processor)
          processor.connect(silentGain)
          processorRef.current = processor

          processor.onaudioprocess = (e) => {
            if (isMutedRef.current) return
            const pcmData = e.inputBuffer.getChannelData(0)
            const int16 = new Int16Array(pcmData.length)
            for (let i = 0; i < pcmData.length; i++) {
              int16[i] = Math.max(-32768, Math.min(32767, Math.floor(pcmData[i] * 32768)))
            }
            const bytes = new Uint8Array(int16.buffer)
            let binary = ''
            for (let i = 0; i < bytes.length; i++) {
              binary += String.fromCharCode(bytes[i])
            }
            const base64 = btoa(binary)

            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({
                type: 'audio',
                audio: base64,
                sampleRate,
              }))
            }
          }

          setVoiceStatus('listening')
        } catch (micErr) {
          setErrorMessage('Microphone access denied -- please enable it in your browser settings.')
          setVoiceStatus('error')
        }
      }

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)

          if (msg.type === 'audio' && msg.audio) {
            setVoiceStatus('speaking')
            const binaryStr = atob(msg.audio)
            const bytes = new Uint8Array(binaryStr.length)
            for (let i = 0; i < binaryStr.length; i++) {
              bytes[i] = binaryStr.charCodeAt(i)
            }
            const int16 = new Int16Array(bytes.buffer)
            const float32 = new Float32Array(int16.length)
            for (let i = 0; i < int16.length; i++) {
              float32[i] = int16[i] / 32768
            }

            const playbackCtx = audioContextRef.current
            if (playbackCtx && playbackCtx.state !== 'closed') {
              const buffer = playbackCtx.createBuffer(1, float32.length, sampleRateRef.current)
              buffer.getChannelData(0).set(float32)

              const sourceNode = playbackCtx.createBufferSource()
              sourceNode.buffer = buffer
              sourceNode.connect(playbackCtx.destination)

              const now = playbackCtx.currentTime
              if (nextPlayTimeRef.current < now) nextPlayTimeRef.current = now
              sourceNode.start(nextPlayTimeRef.current)
              nextPlayTimeRef.current += buffer.duration

              sourceNode.onended = () => {
                if (playbackCtx.currentTime >= nextPlayTimeRef.current - 0.05) {
                  setVoiceStatus('listening')
                }
              }
            }
          }

          if (msg.type === 'transcript') {
            const role = msg.role === 'user' ? 'user' : 'agent'
            const text = msg.text ?? ''

            if (text.trim()) {
              const entry: TranscriptEntry = {
                id: generateId(),
                role: role as 'user' | 'agent',
                text,
                timestamp: Date.now(),
              }
              setTranscript(prev => [...prev, entry])

              // Parse corrections from agent messages
              if (role === 'agent') {
                const correction = parseCorrection(text)
                if (correction) {
                  setCorrections(prev => [...prev, correction])
                  setNewCorrectionId(correction.id)
                  setVoiceStatus('correcting')
                  setTimeout(() => {
                    setNewCorrectionId(null)
                  }, 2000)
                }
              }
            }
          }

          if (msg.type === 'thinking') {
            // Agent is processing
          }

          if (msg.type === 'clear') {
            nextPlayTimeRef.current = 0
          }

          if (msg.type === 'error') {
            setErrorMessage(msg.message ?? 'An error occurred during the conversation.')
          }
        } catch {
          // ignore parse errors
        }
      }

      ws.onerror = () => {
        setErrorMessage('Connection lost -- please try again.')
        setVoiceStatus('error')
      }

      ws.onclose = () => {
        if (voiceStatus !== 'idle') {
          setVoiceStatus('idle')
        }
      }

      setScreen('conversation')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to start session'
      setErrorMessage(message)
      setVoiceStatus('error')
      setActiveAgentId(null)
    }
  }, [voiceStatus])

  const endSession = useCallback(() => {
    // Clean up audio
    if (wsRef.current) {
      wsRef.current.close()
      wsRef.current = null
    }
    if (processorRef.current) {
      processorRef.current.disconnect()
      processorRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop())
      streamRef.current = null
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close()
      audioContextRef.current = null
    }
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }

    setAudioAnalyser(null)
    setVoiceStatus('idle')
    setActiveAgentId(null)
    nextPlayTimeRef.current = 0

    // Build summary
    const grammarErrors = corrections.filter(c => c.category === 'grammar').length
    const pronunciationErrors = corrections.filter(c => c.category === 'pronunciation').length
    const vocabularyErrors = corrections.filter(c => c.category === 'vocabulary').length
    const fluencyErrors = corrections.filter(c => c.category === 'fluency').length

    const summary: SessionSummary = {
      totalCorrections: corrections.length,
      grammarErrors,
      pronunciationErrors,
      vocabularyErrors,
      fluencyErrors,
      strengths: corrections.length === 0 ? 'Excellent session with no corrections needed! Keep up the great work.' : corrections.length <= 2 ? 'Good conversational flow with only minor errors. You communicate your ideas clearly.' : 'Great effort engaging in conversation. You showed willingness to express complex thoughts.',
      areasToImprove: corrections.length === 0 ? 'Continue practicing to maintain your skill level. Try more challenging topics.' : `Focus on ${grammarErrors > 0 ? 'grammar rules' : ''}${grammarErrors > 0 && vocabularyErrors > 0 ? ' and ' : ''}${vocabularyErrors > 0 ? 'vocabulary precision' : ''}${pronunciationErrors > 0 ? ', pronunciation clarity' : ''}${fluencyErrors > 0 ? ', and speaking fluency' : ''}.`,
    }

    setCurrentSummary(summary)

    const topicName = TOPICS.find(t => t.id === selectedTopic)?.name ?? 'Free Talk'
    const newSession: Session = {
      id: generateId(),
      topic: topicName,
      difficulty,
      date: new Date().toISOString(),
      duration: sessionTimer,
      corrections: [...corrections],
      transcript: [...transcript],
      summary,
    }

    const updated = [newSession, ...sessions]
    setSessions(updated)
    saveSessions(updated)

    setScreen('summary')
  }, [corrections, transcript, sessionTimer, selectedTopic, difficulty, sessions, saveSessions])

  const toggleMute = useCallback(() => {
    setIsMuted(prev => !prev)
  }, [])

  // Clear history
  const clearHistory = useCallback(() => {
    setSessions([])
    localStorage.removeItem('speakeasy_sessions')
  }, [])

  // Sample data derived values
  const displayCorrections = sampleMode && screen === 'conversation' ? SAMPLE_CORRECTIONS : corrections
  const displayTranscript = sampleMode && screen === 'conversation' ? SAMPLE_TRANSCRIPT : transcript
  const displaySessions = sampleMode ? SAMPLE_SESSIONS : sessions
  const displaySummary = sampleMode && screen === 'summary' ? SAMPLE_SESSIONS[0].summary : currentSummary

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground">
        {/* Header */}
        <header className="border-b border-border bg-card">
          <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-8">
              <button onClick={() => { if (voiceStatus !== 'idle' && screen === 'conversation') return; setScreen('topics'); setSelectedHistorySession(null) }} className="flex items-baseline gap-1 group">
                <h1 className="font-serif text-2xl font-bold tracking-tight">SpeakEasy</h1>
                <span className="text-xs text-muted-foreground tracking-widest uppercase ml-1">Coach</span>
              </button>
              <nav className="hidden md:flex items-center gap-1">
                <button onClick={() => { if (voiceStatus !== 'idle' && screen === 'conversation') return; setScreen('topics'); setSelectedHistorySession(null) }} className={cn("px-3 py-1.5 text-sm transition-colors", screen === 'topics' ? "text-foreground font-medium border-b-2 border-foreground" : "text-muted-foreground hover:text-foreground")}>
                  Practice
                </button>
                <button onClick={() => { if (voiceStatus !== 'idle' && screen === 'conversation') return; setScreen('history'); setSelectedHistorySession(null) }} className={cn("px-3 py-1.5 text-sm transition-colors", screen === 'history' ? "text-foreground font-medium border-b-2 border-foreground" : "text-muted-foreground hover:text-foreground")}>
                  History
                </button>
              </nav>
            </div>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                <span>Sample Data</span>
                <Switch checked={sampleMode} onCheckedChange={setSampleMode} />
              </label>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="max-w-6xl mx-auto px-6 py-8">
          {/* Topic Selection Screen */}
          {screen === 'topics' && (
            <div className="space-y-10">
              <div className="max-w-2xl">
                <h2 className="font-serif text-4xl font-bold tracking-tight leading-tight">Choose a conversation topic</h2>
                <p className="text-muted-foreground mt-3 leading-relaxed">Select a topic to practice your English speaking skills. The coach will engage you in natural dialogue and provide real-time corrections.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {TOPICS.map(topic => (
                  <TopicCard key={topic.id} topic={topic} selected={selectedTopic === topic.id} onClick={() => setSelectedTopic(topic.id)} />
                ))}
              </div>

              <Separator />

              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                <div>
                  <p className="text-sm font-medium mb-3">Difficulty Level</p>
                  <div className="flex gap-0">
                    {(['beginner', 'intermediate', 'advanced'] as Difficulty[]).map(level => (
                      <button key={level} onClick={() => setDifficulty(level)} className={cn("px-4 py-2 text-sm border transition-colors capitalize", difficulty === level ? "bg-primary text-primary-foreground border-primary" : "bg-card text-foreground border-border hover:bg-muted")}>
                        {level}
                      </button>
                    ))}
                  </div>
                </div>

                <Button disabled={!selectedTopic} onClick={startSession} className="h-12 px-8 text-base font-medium" size="lg">
                  <FiMic className="w-5 h-5 mr-2" />
                  Start Conversation
                </Button>
              </div>

              {/* Agent Info */}
              <div className="mt-6">
                <AgentStatusPanel status={voiceStatus} activeAgentId={activeAgentId} />
              </div>
            </div>
          )}

          {/* Conversation Screen */}
          {screen === 'conversation' && (
            <div className="space-y-6">
              {/* Top bar: topic + timer + controls */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Badge variant="outline" className="text-xs uppercase tracking-wider">{TOPICS.find(t => t.id === selectedTopic)?.name ?? 'Free Talk'}</Badge>
                  <Badge variant="outline" className="text-xs uppercase tracking-wider capitalize">{difficulty}</Badge>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1.5 text-sm font-mono text-muted-foreground">
                    <FiClock className="w-4 h-4" />
                    <span>{formatDuration(sampleMode ? 247 : sessionTimer)}</span>
                  </div>
                  <Badge className={cn("text-xs uppercase tracking-wider", voiceStatus === 'listening' ? "bg-primary text-primary-foreground" : voiceStatus === 'speaking' ? "bg-[hsl(0,80%,45%)] text-white" : voiceStatus === 'correcting' ? "bg-[hsl(220,70%,45%)] text-white" : voiceStatus === 'connecting' ? "bg-muted text-muted-foreground" : "bg-muted text-muted-foreground")}>
                    {voiceStatus === 'listening' ? 'Listening' : voiceStatus === 'speaking' ? 'Speaking' : voiceStatus === 'correcting' ? 'Correcting' : voiceStatus === 'connecting' ? 'Connecting' : voiceStatus === 'error' ? 'Error' : 'Idle'}
                  </Badge>
                </div>
              </div>

              {errorMessage && (
                <div className="flex items-start gap-3 p-4 border border-[hsl(0,80%,45%)] bg-[hsl(0,80%,95%)] text-foreground">
                  <FiAlertCircle className="w-5 h-5 text-[hsl(0,80%,45%)] flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm">{errorMessage}</p>
                    <button onClick={() => setErrorMessage(null)} className="text-xs text-muted-foreground underline mt-1">Dismiss</button>
                  </div>
                </div>
              )}

              {/* Main conversation layout */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Center: Waveform + Controls + Transcript */}
                <div className={cn("space-y-6", showCorrections ? "lg:col-span-2" : "lg:col-span-3")}>
                  {/* Waveform */}
                  <Card className="border border-border shadow-none">
                    <CardContent className="p-8 flex flex-col items-center justify-center">
                      <WaveformVisualizer status={sampleMode ? 'listening' : voiceStatus} audioAnalyser={audioAnalyser} />

                      <div className="flex items-center gap-4 mt-8">
                        <Button variant={isMuted ? "destructive" : "outline"} size="lg" className="w-14 h-14 p-0" onClick={toggleMute} disabled={voiceStatus === 'idle' || voiceStatus === 'connecting'}>
                          {isMuted ? <FiMicOff className="w-6 h-6" /> : <FiMic className="w-6 h-6" />}
                        </Button>
                        <Button variant="destructive" size="lg" className="h-14 px-8" onClick={endSession}>
                          <FiSquare className="w-5 h-5 mr-2" />
                          End Session
                        </Button>
                      </div>

                      {isMuted && <p className="text-xs text-[hsl(0,80%,45%)] mt-3">Microphone is muted</p>}
                    </CardContent>
                  </Card>

                  {/* Transcript */}
                  <Card className="border border-border shadow-none">
                    <CardHeader className="pb-3">
                      <CardTitle className="font-serif text-base font-bold tracking-tight">Conversation</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div ref={transcriptScrollRef} className="h-64 overflow-y-auto space-y-3 pr-2">
                        {displayTranscript.length === 0 && !sampleMode && (
                          <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                            <p>{voiceStatus === 'connecting' ? 'Connecting to coach...' : 'Start speaking to begin the conversation'}</p>
                          </div>
                        )}
                        {displayTranscript.map(entry => (
                          <div key={entry.id} className={cn("flex", entry.role === 'user' ? "justify-end" : "justify-start")}>
                            <div className={cn("max-w-[80%] px-4 py-3 text-sm leading-relaxed", entry.role === 'user' ? "bg-primary text-primary-foreground" : "bg-muted text-foreground border border-border")}>
                              <p className="text-[10px] uppercase tracking-widest mb-1 opacity-70">{entry.role === 'user' ? 'You' : 'Coach'}</p>
                              <p>{entry.text}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Right: Corrections Panel */}
                <div className="lg:col-span-1">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-serif text-base font-bold tracking-tight">Live Corrections</h3>
                    <button onClick={() => setShowCorrections(!showCorrections)} className="text-xs text-muted-foreground hover:text-foreground transition-colors lg:hidden">
                      {showCorrections ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  <div ref={correctionsScrollRef} className={cn("max-h-[500px] overflow-y-auto", !showCorrections && "hidden lg:block")}>
                    {displayCorrections.length === 0 && !sampleMode ? (
                      <div className="border border-dashed border-border p-8 text-center">
                        <FiCheck className="w-8 h-8 mx-auto text-muted-foreground mb-3" />
                        <p className="text-sm text-muted-foreground">No corrections yet</p>
                        <p className="text-xs text-muted-foreground mt-1">Corrections will appear here as you speak</p>
                      </div>
                    ) : (
                      displayCorrections.map(c => (
                        <CorrectionCard key={c.id} correction={c} isNew={c.id === newCorrectionId} />
                      ))
                    )}
                  </div>

                  {displayCorrections.length > 0 && (
                    <div className="mt-3 p-3 border border-border bg-muted">
                      <p className="text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">{displayCorrections.length}</span> correction{displayCorrections.length !== 1 ? 's' : ''} this session
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Agent status */}
              <AgentStatusPanel status={sampleMode ? 'listening' : voiceStatus} activeAgentId={sampleMode ? AGENT_ID : activeAgentId} />
            </div>
          )}

          {/* Session Summary Screen */}
          {screen === 'summary' && (
            <div className="space-y-8 max-w-3xl mx-auto">
              <div>
                <button onClick={() => { setScreen('topics'); setCurrentSummary(null) }} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4">
                  <FiArrowLeft className="w-4 h-4" />
                  Back to topics
                </button>
                <h2 className="font-serif text-3xl font-bold tracking-tight">Session Complete</h2>
                <p className="text-muted-foreground mt-2 leading-relaxed">Here is a summary of your practice session.</p>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card className="border border-border shadow-none">
                  <CardContent className="p-5 text-center">
                    <FiClock className="w-5 h-5 mx-auto text-muted-foreground mb-2" />
                    <p className="text-2xl font-bold font-mono">{formatDuration(sampleMode ? 420 : sessionTimer)}</p>
                    <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wider">Duration</p>
                  </CardContent>
                </Card>
                <Card className="border border-border shadow-none">
                  <CardContent className="p-5 text-center">
                    <FiAlertCircle className="w-5 h-5 mx-auto text-[hsl(0,80%,45%)] mb-2" />
                    <p className="text-2xl font-bold font-mono">{displaySummary?.totalCorrections ?? 0}</p>
                    <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wider">Corrections</p>
                  </CardContent>
                </Card>
                <Card className="border border-border shadow-none">
                  <CardContent className="p-5 text-center">
                    <FiMessageCircle className="w-5 h-5 mx-auto text-muted-foreground mb-2" />
                    <p className="text-2xl font-bold font-mono">{sampleMode ? SAMPLE_TRANSCRIPT.length : transcript.length}</p>
                    <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wider">Exchanges</p>
                  </CardContent>
                </Card>
                <Card className="border border-border shadow-none">
                  <CardContent className="p-5 text-center">
                    <FiAward className="w-5 h-5 mx-auto text-muted-foreground mb-2" />
                    <p className="text-2xl font-bold font-mono capitalize">{difficulty}</p>
                    <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wider">Level</p>
                  </CardContent>
                </Card>
              </div>

              {/* Error breakdown */}
              {(displaySummary?.totalCorrections ?? 0) > 0 && (
                <Card className="border border-border shadow-none">
                  <CardHeader>
                    <CardTitle className="font-serif text-lg font-bold tracking-tight">Error Breakdown</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {[
                      { label: 'Grammar', count: displaySummary?.grammarErrors ?? 0, total: displaySummary?.totalCorrections ?? 1 },
                      { label: 'Pronunciation', count: displaySummary?.pronunciationErrors ?? 0, total: displaySummary?.totalCorrections ?? 1 },
                      { label: 'Vocabulary', count: displaySummary?.vocabularyErrors ?? 0, total: displaySummary?.totalCorrections ?? 1 },
                      { label: 'Fluency', count: displaySummary?.fluencyErrors ?? 0, total: displaySummary?.totalCorrections ?? 1 },
                    ].map(item => (
                      <div key={item.label}>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-sm">{item.label}</span>
                          <span className="text-sm font-mono font-medium">{item.count}</span>
                        </div>
                        <Progress value={item.total > 0 ? (item.count / item.total) * 100 : 0} className="h-2" />
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Strengths & Areas to Improve */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="border border-border shadow-none">
                  <CardHeader className="pb-2">
                    <CardTitle className="font-serif text-base font-bold tracking-tight flex items-center gap-2">
                      <FiTrendingUp className="w-4 h-4" />
                      Strengths
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground leading-relaxed">{displaySummary?.strengths ?? 'Complete a session to see your strengths.'}</p>
                  </CardContent>
                </Card>
                <Card className="border border-border shadow-none">
                  <CardHeader className="pb-2">
                    <CardTitle className="font-serif text-base font-bold tracking-tight flex items-center gap-2">
                      <FiZap className="w-4 h-4" />
                      Areas to Improve
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground leading-relaxed">{displaySummary?.areasToImprove ?? 'Complete a session to see areas for improvement.'}</p>
                  </CardContent>
                </Card>
              </div>

              {/* Corrections Timeline */}
              {(sampleMode ? SAMPLE_CORRECTIONS : corrections).length > 0 && (
                <Card className="border border-border shadow-none">
                  <CardHeader>
                    <CardTitle className="font-serif text-lg font-bold tracking-tight">Corrections Timeline</CardTitle>
                    <CardDescription>All corrections from this session in chronological order</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ScrollArea className="max-h-96">
                      <div className="space-y-0">
                        {(sampleMode ? SAMPLE_CORRECTIONS : corrections).map((c, idx) => (
                          <div key={c.id}>
                            <CorrectionCard correction={c} />
                            {idx < (sampleMode ? SAMPLE_CORRECTIONS : corrections).length - 1 && <div className="w-px h-4 bg-border mx-auto" />}
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  </CardContent>
                </Card>
              )}

              <div className="flex justify-center pt-4">
                <Button onClick={() => { setScreen('topics'); setCurrentSummary(null); setCorrections([]); setTranscript([]) }} size="lg" className="h-12 px-8 text-base font-medium">
                  <FiPlay className="w-5 h-5 mr-2" />
                  Start New Session
                </Button>
              </div>

              {/* Agent Info */}
              <AgentStatusPanel status="idle" activeAgentId={null} />
            </div>
          )}

          {/* Session History Screen */}
          {screen === 'history' && !selectedHistorySession && (
            <div className="space-y-8">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="font-serif text-3xl font-bold tracking-tight">Session History</h2>
                  <p className="text-muted-foreground mt-2 leading-relaxed">Review your past practice sessions and track your progress.</p>
                </div>
                {displaySessions.length > 0 && !sampleMode && (
                  <Button variant="outline" size="sm" onClick={clearHistory} className="text-xs">
                    <FiTrash2 className="w-3.5 h-3.5 mr-1.5" />
                    Clear All
                  </Button>
                )}
              </div>

              {displaySessions.length === 0 ? (
                <Card className="border border-dashed border-border shadow-none">
                  <CardContent className="py-16 text-center">
                    <FiBookOpen className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <h3 className="font-serif text-xl font-bold tracking-tight mb-2">No sessions yet</h3>
                    <p className="text-sm text-muted-foreground max-w-sm mx-auto leading-relaxed">Start your first conversation to begin tracking your English speaking progress.</p>
                    <Button onClick={() => setScreen('topics')} className="mt-6" size="lg">
                      <FiMic className="w-4 h-4 mr-2" />
                      Start Practicing
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {displaySessions.map(session => (
                    <SessionHistoryCard key={session.id} session={session} onClick={() => setSelectedHistorySession(session)} />
                  ))}
                </div>
              )}

              {/* Agent Info */}
              <AgentStatusPanel status="idle" activeAgentId={null} />
            </div>
          )}

          {/* Session History Detail */}
          {screen === 'history' && selectedHistorySession && (
            <div className="space-y-8 max-w-3xl mx-auto">
              <div>
                <button onClick={() => setSelectedHistorySession(null)} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4">
                  <FiArrowLeft className="w-4 h-4" />
                  Back to history
                </button>
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="font-serif text-3xl font-bold tracking-tight">{selectedHistorySession.topic}</h2>
                    <p className="text-muted-foreground mt-1 text-sm">{formatDate(selectedHistorySession.date)} &middot; {selectedHistorySession.difficulty}</p>
                  </div>
                  <Badge variant="outline" className="text-xs uppercase tracking-wider capitalize">{selectedHistorySession.difficulty}</Badge>
                </div>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card className="border border-border shadow-none">
                  <CardContent className="p-5 text-center">
                    <p className="text-2xl font-bold font-mono">{formatDuration(selectedHistorySession.duration)}</p>
                    <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wider">Duration</p>
                  </CardContent>
                </Card>
                <Card className="border border-border shadow-none">
                  <CardContent className="p-5 text-center">
                    <p className="text-2xl font-bold font-mono">{selectedHistorySession.summary?.totalCorrections ?? 0}</p>
                    <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wider">Corrections</p>
                  </CardContent>
                </Card>
                <Card className="border border-border shadow-none">
                  <CardContent className="p-5 text-center">
                    <p className="text-2xl font-bold font-mono">{Array.isArray(selectedHistorySession.transcript) ? selectedHistorySession.transcript.length : 0}</p>
                    <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wider">Exchanges</p>
                  </CardContent>
                </Card>
                <Card className="border border-border shadow-none">
                  <CardContent className="p-5 text-center">
                    <p className="text-2xl font-bold font-mono capitalize">{selectedHistorySession.difficulty}</p>
                    <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wider">Level</p>
                  </CardContent>
                </Card>
              </div>

              {/* Error breakdown */}
              {(selectedHistorySession.summary?.totalCorrections ?? 0) > 0 && (
                <Card className="border border-border shadow-none">
                  <CardHeader>
                    <CardTitle className="font-serif text-lg font-bold tracking-tight">Error Breakdown</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {[
                      { label: 'Grammar', count: selectedHistorySession.summary?.grammarErrors ?? 0, total: selectedHistorySession.summary?.totalCorrections ?? 1 },
                      { label: 'Pronunciation', count: selectedHistorySession.summary?.pronunciationErrors ?? 0, total: selectedHistorySession.summary?.totalCorrections ?? 1 },
                      { label: 'Vocabulary', count: selectedHistorySession.summary?.vocabularyErrors ?? 0, total: selectedHistorySession.summary?.totalCorrections ?? 1 },
                      { label: 'Fluency', count: selectedHistorySession.summary?.fluencyErrors ?? 0, total: selectedHistorySession.summary?.totalCorrections ?? 1 },
                    ].map(item => (
                      <div key={item.label}>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-sm">{item.label}</span>
                          <span className="text-sm font-mono font-medium">{item.count}</span>
                        </div>
                        <Progress value={item.total > 0 ? (item.count / item.total) * 100 : 0} className="h-2" />
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Strengths & Areas */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="border border-border shadow-none">
                  <CardHeader className="pb-2">
                    <CardTitle className="font-serif text-base font-bold tracking-tight flex items-center gap-2">
                      <FiTrendingUp className="w-4 h-4" />
                      Strengths
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground leading-relaxed">{selectedHistorySession.summary?.strengths ?? 'No data available.'}</p>
                  </CardContent>
                </Card>
                <Card className="border border-border shadow-none">
                  <CardHeader className="pb-2">
                    <CardTitle className="font-serif text-base font-bold tracking-tight flex items-center gap-2">
                      <FiZap className="w-4 h-4" />
                      Areas to Improve
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground leading-relaxed">{selectedHistorySession.summary?.areasToImprove ?? 'No data available.'}</p>
                  </CardContent>
                </Card>
              </div>

              {/* Corrections */}
              {Array.isArray(selectedHistorySession.corrections) && selectedHistorySession.corrections.length > 0 && (
                <Card className="border border-border shadow-none">
                  <CardHeader>
                    <CardTitle className="font-serif text-lg font-bold tracking-tight">Corrections</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ScrollArea className="max-h-96">
                      {selectedHistorySession.corrections.map(c => (
                        <CorrectionCard key={c.id} correction={c} />
                      ))}
                    </ScrollArea>
                  </CardContent>
                </Card>
              )}

              {/* Transcript */}
              {Array.isArray(selectedHistorySession.transcript) && selectedHistorySession.transcript.length > 0 && (
                <Card className="border border-border shadow-none">
                  <CardHeader>
                    <CardTitle className="font-serif text-lg font-bold tracking-tight">Full Transcript</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ScrollArea className="max-h-96">
                      <div className="space-y-3">
                        {selectedHistorySession.transcript.map(entry => (
                          <div key={entry.id} className={cn("flex", entry.role === 'user' ? "justify-end" : "justify-start")}>
                            <div className={cn("max-w-[80%] px-4 py-3 text-sm leading-relaxed", entry.role === 'user' ? "bg-primary text-primary-foreground" : "bg-muted text-foreground border border-border")}>
                              <p className="text-[10px] uppercase tracking-widest mb-1 opacity-70">{entry.role === 'user' ? 'You' : 'Coach'}</p>
                              <p>{entry.text}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  </CardContent>
                </Card>
              )}

              <div className="flex justify-center pt-4">
                <Button onClick={() => { setSelectedHistorySession(null); setScreen('topics') }} size="lg" className="h-12 px-8 text-base font-medium">
                  <FiPlay className="w-5 h-5 mr-2" />
                  Start New Session
                </Button>
              </div>
            </div>
          )}
        </main>

        {/* Footer */}
        <footer className="border-t border-border mt-16">
          <div className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between">
            <p className="text-xs text-muted-foreground">SpeakEasy English Speaking Coach</p>
            <p className="text-xs text-muted-foreground">Powered by AI Voice Agent</p>
          </div>
        </footer>
      </div>
    </ErrorBoundary>
  )
}
