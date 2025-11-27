import React, { useState, useEffect } from 'react';
import { Video, VideoOff, Mic, MicOff, PhoneOff, X, Minimize2, Maximize2 } from 'lucide-react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../../firebase';

const VideoCall = ({ user, userProfile, conversationId, onClose }) => {
  const [isMinimized, setIsMinimized] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);

  const roomName = `no-me-extranes-${conversationId}`;
  const jitsiUrl = `https://meet.jit.si/${roomName}`;

  useEffect(() => {
    // Notificar a otros usuarios que estás iniciando una llamada
    const notifyCall = async () => {
      try {
        await addDoc(collection(db, 'calls'), {
          caller: user.uid,
          callerName: userProfile?.name || 'Alguien',
          conversationId,
          roomName,
          createdAt: serverTimestamp(),
          active: true
        });
      } catch (error) {
        console.error('Error al notificar llamada:', error);
      }
    };

    notifyCall();
  }, [user, userProfile, conversationId, roomName]);

  if (isMinimized) {
    return (
      <div className="video-call-minimized" onClick={() => setIsMinimized(false)}>
        <Video size={20} />
        <span>Videollamada activa</span>
      </div>
    );
  }

  return (
    <div className="video-call-container">
      <div className="video-call-header">
        <h4>📹 Videollamada</h4>
        <div className="video-call-header-actions">
          <button 
            onClick={() => setIsMinimized(true)} 
            className="icon-btn"
            title="Minimizar"
          >
            <Minimize2 size={18} />
          </button>
          <button 
            onClick={onClose} 
            className="icon-btn close-btn"
            title="Cerrar"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      <div className="video-call-body">
        <iframe
          src={jitsiUrl}
          allow="camera; microphone; fullscreen; display-capture"
          className="jitsi-iframe"
          title="Videollamada"
        />
      </div>

      <div className="video-call-controls">
        <button 
          onClick={() => setIsMuted(!isMuted)} 
          className={`control-btn ${isMuted ? 'active' : ''}`}
          title={isMuted ? 'Activar micrófono' : 'Silenciar micrófono'}
        >
          {isMuted ? <MicOff size={20} /> : <Mic size={20} />}
        </button>

        <button 
          onClick={() => setIsVideoOff(!isVideoOff)} 
          className={`control-btn ${isVideoOff ? 'active' : ''}`}
          title={isVideoOff ? 'Activar cámara' : 'Desactivar cámara'}
        >
          {isVideoOff ? <VideoOff size={20} /> : <Video size={20} />}
        </button>

        <button 
          onClick={onClose} 
          className="control-btn hangup-btn"
          title="Colgar"
        >
          <PhoneOff size={20} />
        </button>
      </div>
    </div>
  );
};

export default VideoCall;
