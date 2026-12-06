"use client"

import { formatNumber } from "@/lib/date-utils"
import { siteLocale } from "@/lib/i18n/locale"
import type WaveSurfer from "wavesurfer.js"
import { recordReaderAction } from "@/lib/reader-counters"
import { message } from "@/lib/i18n"

import { useRef, useEffect, useState } from "react"
import { Play, Pause, Volume2, VolumeX, Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { cn } from "@/lib/utils"

// Define the props for our component
interface AudioPlayerProps {
  audioUrl: string
  title?: string
  documentId?: string
  className?: string
}

const timeFormatter = new Intl.NumberFormat(siteLocale.tag, {
  minimumIntegerDigits: 2,
  numberingSystem: siteLocale.numberingSystem,
  useGrouping: false,
})

const AudioPlayer = ({ audioUrl, title, documentId, className }: AudioPlayerProps) => {
  // Refs
  const containerRef = useRef<HTMLDivElement>(null)
  const countedPlay = useRef(false)
  const wavesurferRef = useRef<WaveSurfer | null>(null)

  // State
  const [isPlaying, setIsPlaying] = useState(false)
  const [duration, setDuration] = useState(0)
  const [currentTime, setCurrentTime] = useState(0)
  const [volume, setVolume] = useState(0.7)
  const [isReady, setIsReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [isVolumeVisible, setIsVolumeVisible] = useState(false)
  const [playbackRate, setPlaybackRate] = useState(1)

  // Available playback speeds - keep it simple with just 4 common options
  const playbackSpeeds = [0.5, 1, 1.5, 2]

  // Initialize WaveSurfer
  useEffect(() => {
    if (!containerRef.current) return
    let disposed = false
    const playbackListener = new AbortController()

    // Cleanup function to destroy previous instance
    const cleanup = () => {
      if (wavesurferRef.current) {
        wavesurferRef.current.destroy()
        wavesurferRef.current = null
      }
    }

    // Dynamic import of WaveSurfer
    const initWaveSurfer = async () => {
      try {
        // Import WaveSurfer dynamically
        const WaveSurferModule = await import("wavesurfer.js")
        const WaveSurfer = WaveSurferModule.default
        const container = containerRef.current
        if (disposed || !container) return

        // Clean up previous instance
        cleanup()

        // Create WaveSurfer instance
        const wavesurfer = WaveSurfer.create({
          container,
          waveColor: "rgb(229, 195, 189)", // Light version of our primary color
          progressColor: "rgb(208, 76, 40)", // #d04c28 - our primary color
          url: audioUrl,
          height: 60,
          barWidth: 3,
          barGap: 1,
          barRadius: 2,
          cursorWidth: 0,
          normalize: true,
        })

        wavesurferRef.current = wavesurfer
        wavesurfer.getMediaElement()?.addEventListener("playing", () => {
          if (countedPlay.current) return
          countedPlay.current = true
          recordReaderAction("audio-plays", documentId)
        }, { once: true, signal: playbackListener.signal })

        // Set up event listeners
        wavesurfer.on("ready", () => {
          setIsReady(true)
          setDuration(wavesurfer.getDuration())
        })

        wavesurfer.on("timeupdate", (currentTime: number) => {
          setCurrentTime(currentTime)
        })

        wavesurfer.on("finish", () => {
          setIsPlaying(false)
        })

        wavesurfer.on("play", () => {
          setIsPlaying(true)
        })

        wavesurfer.on("pause", () => {
          setIsPlaying(false)
        })

        // Handle errors
        wavesurfer.on("error", () => {
          if (!disposed) setFailed(true)
        })
      } catch {
        if (!disposed) setFailed(true)
      }
    }

    initWaveSurfer()

    // Cleanup on component unmount
    return () => {
      disposed = true
      playbackListener.abort()
      cleanup()
    }
  }, [audioUrl, documentId])

  // Effect to update playback rate when it changes
  useEffect(() => {
    if (wavesurferRef.current && isReady) {
      wavesurferRef.current.setPlaybackRate(playbackRate)
    }
  }, [playbackRate, isReady])

  useEffect(() => {
    if (isReady) wavesurferRef.current?.setVolume(isMuted ? 0 : volume)
  }, [isReady, isMuted, volume])

  // Handle play/pause
  const togglePlay = () => {
    if (!wavesurferRef.current || !isReady) return

    if (isPlaying) {
      wavesurferRef.current.pause()
    } else {
      void wavesurferRef.current.play().catch(() => setFailed(true))
    }
  }

  // Handle volume change
  const handleVolumeChange = (value: number[]) => {
    if (!wavesurferRef.current || !isReady) return

    const newVolume = value[0]
    setVolume(newVolume)

    if (newVolume === 0) {
      setIsMuted(true)
    } else {
      setIsMuted(false)
    }
  }

  // Handle mute toggle
  const toggleMute = () => {
    if (!wavesurferRef.current || !isReady) return

    setIsMuted((muted) => !muted)
  }

  // Handle playback rate change
  const changePlaybackRate = (rate: number) => {
    if (!wavesurferRef.current || !isReady) return

    // Update state
    setPlaybackRate(rate)

    // The effect will handle updating the wavesurfer instance
  }

  // Format time
  const formatTime = (time: number) => {
    const elapsed = Number.isFinite(time) ? Math.max(0, time) : 0
    return `${timeFormatter.format(Math.floor(elapsed / 60))}:${timeFormatter.format(Math.floor(elapsed % 60))}`
  }

  // Handle download
  const handleDownload = () => {
    if (!audioUrl) return

    const link = document.createElement("a")
    link.href = audioUrl
    link.download = title ? title.replace(/\s+/g, "-").toLowerCase() + ".mp3" : "audio.mp3"
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div className={cn("bg-muted/30 rounded-lg p-3 sm:p-4 my-6", className)}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex-1"></div>
        <div className="flex items-center space-x-2">
          <span className="text-xs text-muted-foreground font-content">
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3 sm:gap-4 mb-4">
        {/* Larger play button on the left */}
        <Button
          variant="default"
          size="icon"
          className="h-12 w-12 sm:h-14 sm:w-14 rounded-full flex-shrink-0"
          onClick={togglePlay}
          disabled={!isReady}
          aria-label={message(isPlaying ? "pause" : "play")}
        >
          {isPlaying ? <Pause className="h-6 w-6 sm:h-7 sm:w-7" /> : <Play className="h-6 w-6 sm:h-7 sm:w-7 ml-0.5" />}
        </Button>

        {/* WaveSurfer container */}
        <div className="relative flex-1 h-[50px] sm:h-[60px] bg-muted/20 rounded cursor-pointer">
          <div ref={containerRef} className="w-full h-full" />

          {!isReady && !failed && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div role="status" aria-label={message("loadingAudio")} className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          )}
        </div>
      </div>

      {failed && <p role="status" className="mb-3 text-sm text-muted-foreground">{message("audioLoadError")}</p>}

      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
        {/* Speed control as a segmented button group */}
        <div className="flex rounded-md overflow-hidden border border-border order-2 sm:order-1">
          {playbackSpeeds.map((speed) => (
            <button
              key={speed}
              onClick={() => changePlaybackRate(speed)}
              className={cn(
                "px-1.5 sm:px-2 py-1 text-xs font-medium transition-colors",
                playbackRate === speed ? "bg-primary text-primary-foreground" : "bg-background hover:bg-muted",
              )}
              aria-label={message("playbackSpeed", formatNumber(speed))}
              aria-pressed={playbackRate === speed}
            >
              {formatNumber(speed)}×
            </button>
          ))}
        </div>

        <div className="flex items-center space-x-2 order-1 sm:order-2 w-full sm:w-auto justify-end">
          <div className="relative flex items-center">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 rounded-full p-0"
              onClick={toggleMute}
              onMouseEnter={() => setIsVolumeVisible(true)}
              aria-label={message(isMuted ? "unmute" : "mute")}
            >
              {isMuted || volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </Button>

            <div
              className={`absolute right-8 w-24 transition-opacity duration-200 ${isVolumeVisible ? "opacity-100" : "opacity-0 pointer-events-none"}`}
              onMouseEnter={() => setIsVolumeVisible(true)}
              onMouseLeave={() => setIsVolumeVisible(false)}
            >
              <Slider
                value={[isMuted ? 0 : volume]}
                min={0}
                max={1}
                step={0.01}
                onValueChange={handleVolumeChange}
                aria-label={message("volume")}
              />
            </div>
          </div>

          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 rounded-full p-0"
            onClick={handleDownload}
            aria-label={message("downloadAudio")}
          >
            <Download className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}

export default AudioPlayer
