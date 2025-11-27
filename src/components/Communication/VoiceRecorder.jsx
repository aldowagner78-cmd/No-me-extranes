import React, { useState, useEffect, useRef } from 'react';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../../firebase';
import { collection, addDoc, serverTimestamp, updateDoc, doc } from 'firebase/firestore';
import { db } from '../../firebase';
import { Mic, Square, Play, Pause, Send, X, Trash2 } from 'lucide-react';

const VoiceRecorder = ({ user, userProfile, conversationId, onClose }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [audioBlob, setAudioBlob] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);
  const [recordingTime, setRecordingTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSending, setIsSending] = useState(false);
  
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const audioRef = useRef(new Audio());

  useEffect(() => {
    if (isRecording && !isPaused) {
      timerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRecording, isPaused]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setAudioBlob(blob);
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingTime(0);
    } catch (err) {
      console.error('Error al acceder al micrófono:', err);
      alert('Necesitamos permiso para usar el micrófono 🎤');
    }
  };

  const pauseRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.pause();
      setIsPaused(true);
    }
  };

  const resumeRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'paused') {
      mediaRecorderRef.current.resume();
      setIsPaused(false);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      setIsPaused(false);
    }
  };

  const playPreview = () => {
    if (audioUrl && audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        audioRef.current.src = audioUrl;
        audioRef.current.play();
        setIsPlaying(true);
        audioRef.current.onended = () => setIsPlaying(false);
      }
    }
  };

  const sendVoiceNote = async () => {
    if (!audioBlob) return;
    
    setIsSending(true);

    try {
      // Subir audio a Firebase Storage
      const filename = `voice-notes/${conversationId}/${Date.now()}.webm`;
      const storageRef = ref(storage, filename);
      await uploadBytes(storageRef, audioBlob);
      const downloadURL = await getDownloadURL(storageRef);

      // Guardar mensaje en Firestore
      const messageData = {
        audioUrl: downloadURL,
        type: 'audio',
        sender: user.uid,
        senderName: userProfile?.name || 'Alguien',
        senderAvatar: userProfile?.avatar || '👤',
        createdAt: serverTimestamp(),
        reactions: {},
        duration: recordingTime
      };

      await addDoc(collection(db, 'conversations', conversationId, 'messages'), messageData);
      
      // Actualizar última actividad de la conversación
      await updateDoc(doc(db, 'conversations', conversationId), {
        lastMessage: '🎤 Nota de voz',
        updatedAt: serverTimestamp()
      });

      onClose();
    } catch (error) {
      console.error('Error al enviar nota de voz:', error);
      alert('Error al enviar la nota de voz');
      setIsSending(false);
    }
  };

  const discardRecording = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioBlob(null);
    setAudioUrl(null);
    setRecordingTime(0);
    setIsPlaying(false);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="voice-recorder-panel">
      <div className="voice-recorder-header">
        <h4>🎤 Nota de Voz</h4>
        <button onClick={onClose} className="icon-btn">
          <X size={18} />
        </button>
      </div>

      <div className="voice-recorder-body">
        {!audioBlob ? (
          <>
            <div className="recording-indicator">
              <div className={`pulse-circle ${isRecording && !isPaused ? 'active' : ''}`} />
              <span className="recording-time">{formatTime(recordingTime)}</span>
            </div>

            <div className="recording-controls">
              {!isRecording ? (
                <button onClick={startRecording} className="record-btn">
                  <Mic size={32} />
                  <span>Iniciar Grabación</span>
                </button>
              ) : (
                <>
                  {isPaused ? (
                    <button onClick={resumeRecording} className="control-btn resume">
                      <Play size={24} />
                    </button>
                  ) : (
                    <button onClick={pauseRecording} className="control-btn pause">
                      <Pause size={24} />
                    </button>
                  )}
                  <button onClick={stopRecording} className="control-btn stop">
                    <Square size={24} />
                    <span>Detener</span>
                  </button>
                </>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="preview-section">
              <p>Vista previa ({formatTime(recordingTime)})</p>
              <button onClick={playPreview} className="play-preview-btn">
                {isPlaying ? <Pause size={24} /> : <Play size={24} />}
                <span>{isPlaying ? 'Pausar' : 'Escuchar'}</span>
              </button>
            </div>

            <div className="voice-actions">
              <button onClick={discardRecording} className="discard-btn" disabled={isSending}>
                <Trash2 size={18} />
                Descartar
              </button>
              <button onClick={sendVoiceNote} className="send-voice-btn" disabled={isSending}>
                <Send size={18} />
                {isSending ? 'Enviando...' : 'Enviar'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default VoiceRecorder;
