import React, { useEffect, useRef, useState } from 'react'
import Video from 'twilio-video'

/**
 * VideoRoom — Simplified Twilio video call component.
 * Uses fixed <video> elements for maximum stability.
 * No recording or transcription logic.
 */
export default function VideoRoom({ token, roomName, onEnd, isEnded, isDoctor = false }) {
  const localVideoRef = useRef()
  const remoteVideoRef = useRef()
  const roomRef = useRef(null)
  const localTracksRef = useRef([])
  const [status, setStatus] = useState('Connecting...')

  // ── Cleanup ─────────────────────────────────────────────────────────────
  const cleanup = () => {
    console.log("Cleaning up VideoRoom...")
    if (roomRef.current) {
      roomRef.current.disconnect()
      roomRef.current = null
    }
    localTracksRef.current.forEach(track => {
      track.stop()
      const attachedElements = track.detach()
      attachedElements.forEach(el => el.remove())
    })
    localTracksRef.current = []
  }

  // ── Handle isEnded signal from parent ───────────────────────────────────
  useEffect(() => {
    if (isEnded) {
      console.log("isEnded signal received")
      cleanup()
    }
  }, [isEnded])

  // ── Connection Logic ────────────────────────────────────────────────────
  useEffect(() => {
    if (!token) return
    let mounted = true

    const setup = async () => {
      try {
        setStatus('Starting camera...')
        const tracks = await Video.createLocalTracks({
          audio: true,
          video: { width: 640, height: 480, frameRate: 24 }
        })

        if (!mounted) {
          tracks.forEach(t => t.stop())
          return
        }
        localTracksRef.current = tracks

        // Attach local video immediately
        const videoTrack = tracks.find(t => t.kind === 'video')
        if (videoTrack && localVideoRef.current) {
          videoTrack.attach(localVideoRef.current)
        }

        setStatus('Connecting to room...')
        const room = await Video.connect(token, {
          name: roomName,
          tracks,
          bandwidthProfile: { video: { mode: 'collaboration' } },
          preferredVideoCodecs: ['H264']
        })

        if (!mounted) {
          room.disconnect()
          return
        }
        roomRef.current = room
        setStatus('Connected ✓')

        // ── Participants ──────────────────────────────────────────────────
        const handleParticipant = (participant) => {
          console.log('Participant joined:', participant.identity)

          const subscribe = (track) => {
            if (track.kind === 'video' && remoteVideoRef.current) {
              track.attach(remoteVideoRef.current)
              setStatus('Video live ✓')
            } else if (track.kind === 'audio') {
              // Audio tracks don't need a visible element but need to be in DOM
              const el = track.attach()
              el.style.display = 'none'
              document.body.appendChild(el)
            }
          }

          participant.tracks.forEach(pub => {
            if (pub.isSubscribed) subscribe(pub.track)
          })
          participant.on('trackSubscribed', subscribe)
        }

        room.participants.forEach(handleParticipant)
        room.on('participantConnected', handleParticipant)
        room.on('participantDisconnected', p => {
          console.log('Participant left:', p.identity)
          if (room.participants.size === 0) {
            setStatus('Awaiting participant...')
          }
        })

        room.on('disconnected', () => {
          console.log('Disconnected from room')
          setStatus('Disconnected')
        })

      } catch (err) {
        console.error('VideoRoom error:', err)
        setStatus(`Error: ${err.message}`)
      }
    }

    setup()

    return () => {
      mounted = false
      cleanup()
    }
  }, [token, roomName])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, padding: 20, width: '100%' }}>
      <div style={{
        background: '#0f172a', color: '#4ade80',
        padding: '6px 18px', borderRadius: 20,
        fontSize: '0.8rem', fontWeight: 700,
        border: '1px solid #1e293b',
      }}>
        🔴 {status}
      </div>

      <div style={{ display: 'flex', gap: 16, width: '100%', justifyContent: 'center', flexWrap: 'wrap' }}>
        {/* Local Video Section */}
        <div style={{ flex: '1 1 300px', maxWidth: 460, order: isDoctor ? 2 : 1 }}>
          <p style={{ textAlign: 'center', fontSize: 13, color: '#94a3b8', marginBottom: 8, fontWeight: 700 }}>{isDoctor ? "Doctor" : "Patient"}</p>
          <div style={{ position: 'relative', width: '100%', aspectRatio: '4/3', background: '#1e293b', borderRadius: 16, overflow: 'hidden', border: '2px solid #334155' }}>
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>
        </div>

        {/* Remote Video Section */}
        <div style={{ flex: '1 1 300px', maxWidth: 460, order: isDoctor ? 1 : 2 }}>
          <p style={{ textAlign: 'center', fontSize: 13, color: '#94a3b8', marginBottom: 8, fontWeight: 700 }}>{isDoctor ? "Patient" : "Doctor"}</p>
          <div style={{ position: 'relative', width: '100%', aspectRatio: '4/3', background: '#000', borderRadius: 16, overflow: 'hidden', border: '2px solid #334155' }}>
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
            {status !== 'Video live ✓' && (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: '0.9rem', textAlign: 'center', padding: 20 }}>
                Waiting for patient video...
              </div>
            )}
          </div>
        </div>
      </div>

      <button
        className="dr-btn dr-btn-red"
        onClick={() => {
          cleanup()
          onEnd?.()
        }}
        style={{ marginTop: 8 }}
      >
        End Consultation
      </button>
    </div>
  )
}
