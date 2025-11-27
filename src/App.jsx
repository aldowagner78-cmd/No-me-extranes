import React, { useState, useEffect, useRef } from 'react';
import { auth, db } from './firebase';
import { signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { 
  collection, 
  addDoc, 
  onSnapshot, 
  query, 
  orderBy, 
  serverTimestamp,
  doc,
  updateDoc,
  deleteDoc,
  setDoc,
  limit
} from 'firebase/firestore';
import { 
  Heart, 
  Calendar, 
  Gamepad2, 
  MessageCircle, 
  Plus, 
  Trash2, 
  Send,
  RefreshCw,
  Home,
  Camera,
  Smile,
  Video,
  Palette,
  Search,
  Film,
  Phone,
  Music,
  Mic,
  Square,
  Play,
  Pause,
  Volume2,
  User,
  Bell
} from 'lucide-react';

// Importar nuevos componentes de comunicación
import ChatLayout from './components/Communication/ChatLayout';
import VideoCall from './components/Communication/VideoCall';
import NotificationManager from './components/Communication/NotificationManager';

// ============================================
// COMPONENTE: Gestor de Notificaciones (LEGACY - Ahora en componente separado)
// ============================================
const NotificationManagerLegacy = ({ user }) => {
  const [permission, setPermission] = useState(Notification.permission);
  const lastMsgRef = useRef(null);
  const lastHugRef = useRef(null);
  const lastCallRef = useRef(null);

  useEffect(() => {
    if (permission !== 'granted') return;

    // 1. Escuchar Chat
    const qChat = query(collection(db, 'chat'), orderBy('createdAt', 'desc'), limit(1));
    const unsubChat = onSnapshot(qChat, (snapshot) => {
      if (snapshot.empty) return;
      const msg = snapshot.docs[0].data();
      const msgId = snapshot.docs[0].id;
      
      // Evitar notificar mensajes viejos al cargar
      if (!lastMsgRef.current) {
        lastMsgRef.current = msgId;
        return;
      }

      if (msgId !== lastMsgRef.current && msg.sender !== user.uid) {
        lastMsgRef.current = msgId;
        if (document.hidden) {
          new Notification(`Mensaje de ${msg.senderName}`, {
            body: msg.type === 'audio' ? '🎤 Envió una nota de voz' : msg.text,
            icon: '/pwa-192x192.png',
            tag: 'chat'
          });
          navigator.setAppBadge?.(1);
        }
      }
    });

    // 2. Escuchar Abrazos
    const hugRef = doc(db, 'hugs', 'latest');
    const unsubHug = onSnapshot(hugRef, (docSnap) => {
      if (!docSnap.exists()) return;
      const data = docSnap.data();
      const hugTime = data.timestamp?.toMillis?.() || 0;

      if (!lastHugRef.current) {
        lastHugRef.current = hugTime;
        return;
      }

      if (hugTime > lastHugRef.current && data.sender !== user.uid) {
        lastHugRef.current = hugTime;
        if (document.hidden) {
          new Notification(`¡Abrazo de ${data.senderName}!`, {
            body: 'Te han enviado un abrazo virtual 🤗',
            icon: '/pwa-192x192.png',
            tag: 'hug'
          });
          navigator.setAppBadge?.(1);
        }
      }
    });

    // 3. Escuchar Llamadas
    const qCalls = query(collection(db, 'calls'), orderBy('createdAt', 'desc'), limit(1));
    const unsubCalls = onSnapshot(qCalls, (snapshot) => {
      if (snapshot.empty) return;
      const call = snapshot.docs[0].data();
      const callId = snapshot.docs[0].id;
      const callTime = call.createdAt?.toMillis?.() || 0;
      const now = Date.now();

      if (!lastCallRef.current) {
        lastCallRef.current = callId;
        return;
      }

      // Si es una llamada nueva (menos de 1 min) y no soy yo
      if (callId !== lastCallRef.current && call.caller !== user.uid && (now - callTime < 60000)) {
        lastCallRef.current = callId;
        new Notification(`📞 Llamada de ${call.callerName}`, {
          body: 'Te están invitando a una videollamada. ¡Toca para unirte!',
          icon: '/pwa-192x192.png',
          tag: 'call',
          requireInteraction: true
        });
        navigator.setAppBadge?.(1);
      }
    });

    // Limpiar badge al volver
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        navigator.setAppBadge?.(0);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      unsubChat();
      unsubHug();
      unsubCalls();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [user, permission]);

  const requestPermission = async () => {
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === 'granted') {
      new Notification('¡Notificaciones activadas!', {
        body: 'Te avisaremos cuando alguien te escriba o te llame.',
        icon: '/pwa-192x192.png'
      });
    }
  };

  if (permission === 'granted') return null;

  return (
    <div className="notification-banner">
      <p>Activa las notificaciones para saber cuándo te hablan</p>
      <button onClick={requestPermission} className="enable-notif-btn">
        <Bell size={16} /> Activar
      </button>
    </div>
  );
};

// ============================================
// COMPONENTE: Configuración de Perfil
// ============================================
const UserProfileSetup = ({ user, onProfileSaved }) => {
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState('😊');
  const avatars = ['😊', '🥰', '😎', '🤓', '🦁', '🐱', '🐶', '🦄', '🤖', '👽', '👻', '🤡'];

  const saveProfile = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    
    const profileData = {
      name: name.trim(),
      avatar,
      updatedAt: serverTimestamp()
    };

    await setDoc(doc(db, 'users', user.uid), profileData, { merge: true });
    onProfileSaved(profileData);
  };

  return (
    <div className="profile-setup-container">
      <div className="profile-card">
        <h2>¡Bienvenido!</h2>
        <p>Antes de empezar, ¿quién eres?</p>
        
        <form onSubmit={saveProfile}>
          <div className="avatar-selector">
            <p>Elige tu avatar:</p>
            <div className="avatars-grid">
              {avatars.map(a => (
                <button 
                  key={a} 
                  type="button"
                  className={`avatar-option ${avatar === a ? 'selected' : ''}`}
                  onClick={() => setAvatar(a)}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>

          <div className="name-input-group">
            <label>Tu Nombre:</label>
            <input 
              type="text" 
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Escribe tu nombre..."
              maxLength={15}
              required
            />
          </div>

          <button type="submit" className="save-profile-btn">
            ¡Listo, entrar!
          </button>
        </form>
      </div>
    </div>
  );
};

// ============================================
// COMPONENTE: Adivina el Sonido
// ============================================
const SoundGame = ({ user }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState(null);
  const [audioChunks, setAudioChunks] = useState([]);
  const [answer, setAnswer] = useState('');
  const [sounds, setSounds] = useState([]);
  const [playingId, setPlayingId] = useState(null);
  const audioRef = useRef(new Audio());

  useEffect(() => {
    const q = query(collection(db, 'games_sound'), orderBy('createdAt', 'desc'), limit(10));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setSounds(snapshot.docs.map(d => ({id: d.id, ...d.data()})));
    });
    return () => unsubscribe();
  }, []);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks = [];
      
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = async () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.readAsDataURL(blob);
        reader.onloadend = () => {
          setAudioChunks(reader.result); // Guardamos base64 temporalmente
        };
        stream.getTracks().forEach(track => track.stop());
      };
      
      recorder.start();
      setMediaRecorder(recorder);
      setIsRecording(true);
      setAudioChunks([]);
    } catch (err) {
      console.error("Error al acceder al micrófono:", err);
      alert("Necesitamos permiso para usar el micrófono 🎤");
    }
  };

  const stopRecording = () => {
    if (mediaRecorder && isRecording) {
      mediaRecorder.stop();
      setIsRecording(false);
    }
  };

  const saveSound = async () => {
    if (!audioChunks || !answer.trim()) return;
    await addDoc(collection(db, 'games_sound'), {
      audioUrl: audioChunks,
      answer: answer.trim(),
      author: user.uid,
      createdAt: serverTimestamp(),
      solvedBy: []
    });
    setAudioChunks(null);
    setAnswer('');
  };

  const playSound = (url, id) => {
    if (playingId === id) {
      audioRef.current.pause();
      setPlayingId(null);
    } else {
      audioRef.current.src = url;
      audioRef.current.play();
      setPlayingId(id);
      audioRef.current.onended = () => setPlayingId(null);
    }
  };

  const checkAnswer = async (soundId, correctAnswer, playerGuess) => {
    if (playerGuess.toLowerCase().includes(correctAnswer.toLowerCase())) {
      alert("¡Correcto! 🎉");
      // Aquí podríamos actualizar la BD para marcarlo como resuelto por este usuario
    } else {
      alert("Sigue intentando... 👂");
    }
  };

  return (
    <div className="game-container">
      <h2 className="game-title">👂 Adivina el Sonido</h2>
      <p className="game-instruction">Graba un sonido y deja que adivinen qué es</p>

      <div className="sound-recorder-card">
        {!audioChunks ? (
          <button 
            onMouseDown={startRecording} 
            onMouseUp={stopRecording}
            onTouchStart={startRecording}
            onTouchEnd={stopRecording}
            className={`record-big-btn ${isRecording ? 'recording' : ''}`}
          >
            {isRecording ? <Square size={32} /> : <Mic size={32} />}
            <span>{isRecording ? 'Soltar para terminar' : 'Mantén para grabar'}</span>
          </button>
        ) : (
          <div className="sound-preview">
            <p>¡Sonido grabado!</p>
            <input 
              type="text" 
              placeholder="¿Qué sonido es? (La respuesta)"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
            />
            <div className="sound-actions">
              <button onClick={saveSound} className="save-sound-btn">Guardar Reto</button>
              <button onClick={() => setAudioChunks(null)} className="cancel-btn">Borrar</button>
            </div>
          </div>
        )}
      </div>

      <div className="sounds-list">
        <h3>Retos de Sonido</h3>
        {sounds.map(sound => (
          <div key={sound.id} className="sound-card">
            <button onClick={() => playSound(sound.audioUrl, sound.id)} className="play-btn">
              {playingId === sound.id ? <Pause size={20} /> : <Play size={20} />}
            </button>
            <div className="sound-info">
              <span className="sound-author">Sonido Misterioso</span>
              {sound.author === user.uid ? (
                <span className="sound-answer-reveal">Es: {sound.answer}</span>
              ) : (
                <input 
                  type="text" 
                  placeholder="Adivina..." 
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') checkAnswer(sound.id, sound.answer, e.target.value);
                  }}
                />
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================
// COMPONENTE: Sala de Cine (YouTube Sync)
// ============================================
const CinemaRoom = ({ user }) => {
  const [videoId, setVideoId] = useState('');
  const [inputUrl, setInputUrl] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [syncData, setSyncData] = useState(null);

  useEffect(() => {
    const cinemaRef = doc(db, 'cinema', 'room1');
    const unsubscribe = onSnapshot(cinemaRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setSyncData(data);
        if (data.videoId !== videoId) setVideoId(data.videoId);
        setIsPlaying(data.isPlaying);
      }
    });
    return () => unsubscribe();
  }, [videoId]);

  const loadVideo = async (e) => {
    e.preventDefault();
    let id = '';
    try {
      const url = new URL(inputUrl);
      if (url.hostname.includes('youtube.com')) {
        id = url.searchParams.get('v');
      } else if (url.hostname.includes('youtu.be')) {
        id = url.pathname.slice(1);
      }
    } catch (err) {
      console.error("URL inválida");
    }

    if (id) {
      await setDoc(doc(db, 'cinema', 'room1'), {
        videoId: id,
        isPlaying: true,
        updatedAt: serverTimestamp(),
        updatedBy: user.uid
      });
      setInputUrl('');
    }
  };

  return (
    <div className="game-container">
      <h2 className="game-title">🍿 Sala de Cine</h2>
      <p className="game-instruction">Vean videos de YouTube juntos</p>

      <form onSubmit={loadVideo} className="cinema-form">
        <input 
          type="text" 
          placeholder="Pega un enlace de YouTube aquí..." 
          value={inputUrl}
          onChange={(e) => setInputUrl(e.target.value)}
        />
        <button type="submit"><Search size={18} /></button>
      </form>

      {videoId ? (
        <div className="cinema-screen">
          <iframe
            width="100%"
            height="315"
            src={`https://www.youtube.com/embed/${videoId}?autoplay=1`}
            title="YouTube video player"
            frameBorder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          ></iframe>
          <p className="cinema-status">
            {syncData?.updatedBy === user.uid ? 'Tú pusiste este video' : 'Alguien más puso este video'}
          </p>
        </div>
      ) : (
        <div className="empty-state">
          <Film size={48} />
          <p>No hay video reproduciéndose</p>
        </div>
      )}
    </div>
  );
};

// ============================================
// COMPONENTE: Pizarra de Dibujo (Pictionary)
// ============================================
const DrawingGame = ({ user }) => {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState('#000000');
  const [remoteLines, setRemoteLines] = useState([]);

  useEffect(() => {
    const q = query(collection(db, 'drawing'), orderBy('createdAt', 'asc'), limit(100));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const lines = snapshot.docs.map(d => d.data());
      setRemoteLines(lines);
      drawLines(lines);
    });
    return () => unsubscribe();
  }, []);

  const drawLines = (lines) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    lines.forEach(line => {
      ctx.beginPath();
      ctx.strokeStyle = line.color;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.moveTo(line.x0, line.y0);
      ctx.lineTo(line.x1, line.y1);
      ctx.stroke();
    });
  };

  const startDrawing = (e) => {
    setIsDrawing(true);
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const draw = async (e) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX || e.touches[0].clientX) - rect.left;
    const y = (e.clientY || e.touches[0].clientY) - rect.top;
    
    // Guardar línea localmente para feedback instantáneo (opcional, aquí simplificado)
    
    // Enviar a Firebase (esto puede ser intenso, idealmente agrupar puntos)
    // Para simplificar, enviamos puntos sueltos (no ideal para prod masivo pero ok para familia)
    // Mejor: solo dibujar local y enviar al terminar trazo? No, queremos tiempo real.
    // Simplificación: enviar trazos pequeños.
  };
  
  // Implementación simplificada: Pizarra compartida por turnos o "Muro de Graffiti"
  // Dado que canvas en tiempo real via Firestore es lento/costoso, haremos un "Muro de Dibujos"
  // Donde cada uno hace un dibujo y lo sube como imagen.
  
  const [savedDrawings, setSavedDrawings] = useState([]);
  
  useEffect(() => {
    const q = query(collection(db, 'drawings_gallery'), orderBy('createdAt', 'desc'), limit(10));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setSavedDrawings(snapshot.docs.map(d => ({id: d.id, ...d.data()})));
    });
    return () => unsubscribe();
  }, []);

  const saveDrawing = () => {
    const canvas = canvasRef.current;
    const dataUrl = canvas.toDataURL();
    addDoc(collection(db, 'drawings_gallery'), {
      imageUrl: dataUrl,
      author: user.uid,
      createdAt: serverTimestamp()
    });
    // Limpiar canvas
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  // Función de dibujo local
  const [lastPos, setLastPos] = useState(null);

  const handleDrawStart = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX || e.touches[0].clientX) - rect.left;
    const y = (e.clientY || e.touches[0].clientY) - rect.top;
    setLastPos({ x, y });
    setIsDrawing(true);
  };

  const handleDrawMove = (e) => {
    if (!isDrawing || !lastPos) return;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX || e.touches[0].clientX) - rect.left;
    const y = (e.clientY || e.touches[0].clientY) - rect.top;
    
    const ctx = canvas.getContext('2d');
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.moveTo(lastPos.x, lastPos.y);
    ctx.lineTo(x, y);
    ctx.stroke();
    
    setLastPos({ x, y });
  };

  return (
    <div className="game-container">
      <h2 className="game-title">🎨 Artistas en Familia</h2>
      <p className="game-instruction">Dibuja algo y compártelo en el muro</p>
      
      <div className="drawing-controls">
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
        <button onClick={saveDrawing} className="save-draw-btn">Subir al Muro</button>
        <button onClick={() => {
          const ctx = canvasRef.current.getContext('2d');
          ctx.clearRect(0, 0, 300, 300);
        }} className="clear-btn">Borrar</button>
      </div>

      <canvas
        ref={canvasRef}
        width={300}
        height={300}
        className="drawing-canvas"
        onMouseDown={handleDrawStart}
        onMouseMove={handleDrawMove}
        onMouseUp={stopDrawing}
        onMouseLeave={stopDrawing}
        onTouchStart={handleDrawStart}
        onTouchMove={handleDrawMove}
        onTouchEnd={stopDrawing}
      />

      <div className="drawings-gallery">
        <h3>Muro de Arte</h3>
        <div className="drawings-grid">
          {savedDrawings.map(d => (
            <div key={d.id} className="drawing-card">
              <img src={d.imageUrl} alt="Dibujo" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================
// COMPONENTE: Búsqueda del Tesoro
// ============================================
const ScavengerHunt = ({ user }) => {
  const challenges = [
    "Algo de color ROJO",
    "Una cuchara",
    "Algo que huela rico",
    "Un calcetín divertido",
    "Tu sonrisa más grande",
    "Algo redondo",
    "Una planta o flor",
    "Tu juguete/objeto favorito"
  ];
  
  const [currentChallenge, setCurrentChallenge] = useState(challenges[0]);
  const [uploads, setUploads] = useState([]);

  useEffect(() => {
    // Sincronizar reto actual (opcional, por ahora local o aleatorio diario)
    const dayOfYear = Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / 1000 / 60 / 60 / 24);
    setCurrentChallenge(challenges[dayOfYear % challenges.length]);

    const q = query(collection(db, 'scavenger'), orderBy('createdAt', 'desc'), limit(10));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setUploads(snapshot.docs.map(d => ({id: d.id, ...d.data()})));
    });
    return () => unsubscribe();
  }, []);

  const handleUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      await addDoc(collection(db, 'scavenger'), {
        imageUrl: event.target.result,
        challenge: currentChallenge,
        author: user.uid,
        createdAt: serverTimestamp()
      });
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="game-container">
      <h2 className="game-title">🕵️‍♂️ Búsqueda del Tesoro</h2>
      
      <div className="challenge-card">
        <p className="challenge-label">RETO DE HOY:</p>
        <h3 className="challenge-text">Encuentra: {currentChallenge}</h3>
        <label className="challenge-upload-btn">
          <Camera size={24} />
          <span>¡Lo encontré! (Foto)</span>
          <input type="file" accept="image/*" capture="environment" onChange={handleUpload} style={{display:'none'}} />
        </label>
      </div>

      <div className="scavenger-gallery">
        {uploads.map(u => (
          <div key={u.id} className="scavenger-item">
            <img src={u.imageUrl} alt="Hallazgo" />
            <p className="scavenger-caption">{u.challenge}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================
// COMPONENTE: Abrazo Virtual
// ============================================
const HugButton = ({ user, userProfile }) => {
  const [showHug, setShowHug] = useState(false);
  const [lastHugTime, setLastHugTime] = useState(null);
  const [hugSender, setHugSender] = useState('');

  useEffect(() => {
    if (!user) return;
    const hugRef = doc(db, 'hugs', 'latest');
    const unsubscribe = onSnapshot(hugRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.sender !== user.uid && data.timestamp) {
          const hugTime = data.timestamp.toMillis?.() || 0;
          if (hugTime !== lastHugTime) {
            setLastHugTime(hugTime);
            setHugSender(data.senderName || 'Alguien');
            setShowHug(true);
            if (navigator.vibrate) {
              navigator.vibrate([200, 100, 200]);
            }
            setTimeout(() => setShowHug(false), 4000);
          }
        }
      }
    });
    return () => unsubscribe();
  }, [user, lastHugTime]);

  const sendHug = async () => {
    const hugRef = doc(db, 'hugs', 'latest');
    await setDoc(hugRef, {
      sender: user.uid,
      senderName: userProfile?.name || 'Alguien',
      timestamp: serverTimestamp(),
      message: '¡Te mando un abrazo! 🤗'
    });
  };

  return (
    <>
      <button onClick={sendHug} className="hug-button" title="Enviar abrazo virtual">
        <Heart size={28} fill="white" />
      </button>

      {showHug && (
        <div className="hug-modal">
          <div className="hug-modal-content">
            <div className="emoji">🤗</div>
            <h2>¡Abrazo de {hugSender}!</h2>
            <p>Alguien está pensando en ti</p>
            <button onClick={() => setShowHug(false)}>💕 Gracias</button>
          </div>
        </div>
      )}
    </>
  );
};

// ============================================
// COMPONENTE: Estado de Ánimo
// ============================================
const MoodSelector = ({ user, userProfile }) => {
  const [myMood, setMyMood] = useState(null);
  const [familyMoods, setFamilyMoods] = useState([]);
  const [showSelector, setShowSelector] = useState(false);

  const moods = [
    { emoji: '😊', label: 'Feliz', className: 'happy' },
    { emoji: '🥰', label: 'Con amor', className: 'love' },
    { emoji: '😌', label: 'Tranquilo', className: 'calm' },
    { emoji: '😢', label: 'Triste', className: 'sad' },
    { emoji: '😴', label: 'Cansado', className: 'tired' },
    { emoji: '🤔', label: 'Pensativo', className: 'thinking' },
    { emoji: '😤', label: 'Frustrado', className: 'frustrated' },
    { emoji: '🎉', label: 'Emocionado', className: 'excited' },
  ];

  useEffect(() => {
    if (!user) return;
    const moodsRef = collection(db, 'moods');
    const unsubscribe = onSnapshot(moodsRef, (snapshot) => {
      const moodsData = snapshot.docs.map(d => ({
        odudId: d.id,
        ...d.data()
      }));
      setFamilyMoods(moodsData);
      const mine = moodsData.find(m => m.odudId === user.uid);
      if (mine) setMyMood(mine);
    });
    return () => unsubscribe();
  }, [user]);

  const selectMood = async (mood) => {
    const moodRef = doc(db, 'moods', user.uid);
    await setDoc(moodRef, {
      ...mood,
      odudId: user.uid,
      senderName: userProfile?.name || 'Alguien',
      senderAvatar: userProfile?.avatar || '👤',
      updatedAt: serverTimestamp()
    });
    setShowSelector(false);
  };

  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">
          <Smile size={20} />
          ¿Cómo te sientes hoy?
        </div>
      </div>

      <button 
        onClick={() => setShowSelector(!showSelector)}
        className="mood-selector-btn"
        style={myMood ? { background: getMoodColor(myMood.className) } : {}}
      >
        {myMood ? (
          <>
            <span className="emoji">{myMood.emoji}</span>
            <span className="label">{myMood.label}</span>
          </>
        ) : (
          <span className="placeholder">Toca para seleccionar tu estado</span>
        )}
      </button>

      {showSelector && (
        <div className="mood-grid">
          {moods.map((mood) => (
            <button
              key={mood.emoji}
              onClick={() => selectMood(mood)}
              className={`mood-option ${mood.className}`}
            >
              <span className="emoji">{mood.emoji}</span>
              <span className="label">{mood.label}</span>
            </button>
          ))}
        </div>
      )}

      {familyMoods.filter(m => m.odudId !== user.uid).length > 0 && (
        <div className="family-moods">
          <p className="family-moods-title">Estado de la familia:</p>
          <div className="family-moods-list">
            {familyMoods.filter(m => m.odudId !== user.uid).map((mood, i) => (
              <div 
                key={i} 
                className="family-mood-badge"
                style={{ background: getMoodColor(mood.className) }}
              >
                <span className="mood-avatar">{mood.senderAvatar}</span>
                <div className="mood-info">
                  <span className="mood-name">{mood.senderName}</span>
                  <span className="mood-status">{mood.emoji} {mood.label}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

function getMoodColor(className) {
  const colors = {
    happy: '#fff9c4',
    love: '#f8bbd9',
    calm: '#c8e6c9',
    sad: '#bbdefb',
    tired: '#e1bee7',
    thinking: '#ffe0b2',
    frustrated: '#ffcdd2',
    excited: '#b2ebf2'
  };
  return colors[className] || '#f5f5f5';
}

// ============================================
// COMPONENTE: Foto del Día
// ============================================
const PhotoOfTheDay = ({ user }) => {
  const [photos, setPhotos] = useState([]);
  const [caption, setCaption] = useState('');
  const [showUpload, setShowUpload] = useState(false);

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'photos'),
      orderBy('createdAt', 'desc'),
      limit(10)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const photosData = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data()
      }));
      setPhotos(photosData);
    });
    return () => unsubscribe();
  }, [user]);

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      await addDoc(collection(db, 'photos'), {
        imageData: event.target.result,
        caption: caption || '📸 Momento del día',
        sender: user.uid,
        createdAt: serverTimestamp()
      });
      setCaption('');
      setShowUpload(false);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">
          <Camera size={20} style={{ color: '#7c4dff' }} />
          Fotos del Día
        </div>
        <button onClick={() => setShowUpload(!showUpload)} className="add-btn">
          <Plus size={18} />
        </button>
      </div>

      {showUpload && (
        <div className="photo-upload-form">
          <input
            type="text"
            placeholder="Escribe un mensaje para la foto..."
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
          />
          <label className="photo-upload-label">
            📷 Seleccionar Foto
            <input
              type="file"
              accept="image/*"
              capture="environment"
              style={{ display: 'none' }}
              onChange={handlePhotoUpload}
            />
          </label>
        </div>
      )}

      <div className="photo-gallery">
        {photos.length === 0 ? (
          <div className="empty-state">
            <Camera size={48} />
            <p>No hay fotos aún. ¡Comparte un momento!</p>
          </div>
        ) : (
          photos.map((photo) => (
            <div key={photo.id} className="photo-item">
              <img src={photo.imageData} alt={photo.caption} />
              <div className="photo-item-info">
                <p>{photo.caption}</p>
                <p className="date">
                  {photo.createdAt?.toDate?.()?.toLocaleDateString('es-ES') || 'Ahora'}
                </p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

// ============================================
// COMPONENTE: Vista de Eventos
// ============================================
const EventsView = ({ user }) => {
  const [events, setEvents] = useState([]);
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventDate, setNewEventDate] = useState('');
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'events'), orderBy('date', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const eventsData = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setEvents(eventsData);
    });
    return () => unsubscribe();
  }, [user]);

  const addEvent = async (e) => {
    e.preventDefault();
    if (!newEventTitle || !newEventDate) return;
    await addDoc(collection(db, 'events'), {
      title: newEventTitle,
      date: newEventDate,
      createdBy: user.uid,
      createdAt: serverTimestamp()
    });
    setNewEventTitle('');
    setNewEventDate('');
    setShowForm(false);
  };

  const deleteEvent = async (id) => {
    await deleteDoc(doc(db, 'events', id));
  };

  const getDaysLeft = (dateString) => {
    const eventDate = new Date(dateString + 'T00:00:00');
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffTime = eventDate - today;
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  return (
    <div className="events-view">
      <div className="view-header">
        <h2 className="view-title">📅 Eventos</h2>
        <button onClick={() => setShowForm(!showForm)} className="add-btn primary">
          <Plus size={20} />
        </button>
      </div>

      {showForm && (
        <form onSubmit={addEvent} className="event-form">
          <input
            type="text"
            placeholder="¿Qué evento quieres recordar?"
            value={newEventTitle}
            onChange={(e) => setNewEventTitle(e.target.value)}
          />
          <input
            type="date"
            value={newEventDate}
            onChange={(e) => setNewEventDate(e.target.value)}
          />
          <button type="submit">Guardar Evento</button>
        </form>
      )}

      <div className="events-list">
        {events.length === 0 ? (
          <div className="empty-state">
            <Calendar size={48} />
            <p>No hay eventos programados.</p>
            <p>¡Añade uno para empezar la cuenta atrás!</p>
          </div>
        ) : (
          events.map(ev => {
            const days = getDaysLeft(ev.date);
            const isPast = days < 0;
            const isToday = days === 0;
            return (
              <div key={ev.id} className={`event-card ${isToday ? 'today' : ''} ${isPast ? 'past' : ''}`}>
                <div className="event-info">
                  <h3>{ev.title}</h3>
                  <p>{new Date(ev.date + 'T00:00:00').toLocaleDateString('es-ES', { 
                    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' 
                  })}</p>
                </div>
                <div className={`event-countdown ${isToday ? 'today' : ''} ${isPast ? 'past' : ''}`}>
                  <span className="number">
                    {isToday ? '¡Hoy!' : isPast ? 'Pasó' : days}
                  </span>
                  {!isToday && <span className="label">Días</span>}
                </div>
                <button onClick={() => deleteEvent(ev.id)} className="delete-btn">
                  <Trash2 size={16} />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

// ============================================
// COMPONENTE: Selector de Juegos
// ============================================
const GamesView = ({ user, userProfile }) => {
  const [selectedGame, setSelectedGame] = useState(null);

  const games = [
    { id: 'tictactoe', name: 'Tres en Línea', emoji: '⭕', desc: 'El clásico X vs O' },
    { id: 'rps', name: 'Piedra, Papel, Tijeras', emoji: '✂️', desc: 'Desafío rápido' },
    { id: 'memory', name: 'Memoria', emoji: '🧠', desc: 'Encuentra las parejas' },
    { id: 'guess', name: 'Adivina el Número', emoji: '🔢', desc: '¿Puedes adivinarlo?' },
    { id: 'trivia', name: 'Trivia Familiar', emoji: '❓', desc: 'Preguntas divertidas' },
    { id: 'emoji', name: 'Emoji Rápido', emoji: '⚡', desc: 'Reacción veloz' },
    { id: 'cinema', name: 'Sala de Cine', emoji: '🍿', desc: 'Ver videos juntos' },
    { id: 'drawing', name: 'Pizarra Mágica', emoji: '🎨', desc: 'Dibujar y compartir' },
    { id: 'scavenger', name: 'Búsqueda Tesoro', emoji: '🕵️‍♂️', desc: 'Retos con cámara' },
    { id: 'sound', name: 'Adivina Sonido', emoji: '👂', desc: 'Graba y adivina' },
  ];

  if (selectedGame) {
    return (
      <div className="games-view">
        <button onClick={() => setSelectedGame(null)} className="back-btn">
          ← Volver a Juegos
        </button>
        {selectedGame === 'tictactoe' && <TicTacToeGame user={user} userProfile={userProfile} />}
        {selectedGame === 'rps' && <RockPaperScissorsGame user={user} userProfile={userProfile} />}
        {selectedGame === 'memory' && <MemoryGame user={user} userProfile={userProfile} />}
        {selectedGame === 'guess' && <GuessNumberGame user={user} userProfile={userProfile} />}
        {selectedGame === 'trivia' && <TriviaGame user={user} userProfile={userProfile} />}
        {selectedGame === 'emoji' && <EmojiMatchGame user={user} userProfile={userProfile} />}
        {selectedGame === 'cinema' && <CinemaRoom user={user} userProfile={userProfile} />}
        {selectedGame === 'drawing' && <DrawingGame user={user} userProfile={userProfile} />}
        {selectedGame === 'scavenger' && <ScavengerHunt user={user} userProfile={userProfile} />}
        {selectedGame === 'sound' && <SoundGame user={user} userProfile={userProfile} />}
      </div>
    );
  }

  return (
    <div className="games-view">
      <h2 className="games-header">🎮 Juegos</h2>
      <p className="games-subtitle">Elige un juego para jugar juntos</p>
      <div className="games-grid">
        {games.map(game => (
          <button 
            key={game.id} 
            onClick={() => setSelectedGame(game.id)}
            className="game-card"
          >
            <span className="game-card-emoji">{game.emoji}</span>
            <span className="game-card-name">{game.name}</span>
            <span className="game-card-desc">{game.desc}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

// ============================================
// JUEGO 1: Tres en Línea (Tic Tac Toe)
// ============================================
const TicTacToeGame = ({ user }) => {
  const [board, setBoard] = useState(Array(9).fill(null));
  const [xIsNext, setXIsNext] = useState(true);
  const [gameId, setGameId] = useState(null);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'games_tictactoe'), orderBy('createdAt', 'desc'), limit(1));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      if (!snapshot.empty) {
        const latestGame = snapshot.docs[0];
        setGameId(latestGame.id);
        setBoard(latestGame.data().board || Array(9).fill(null));
        setXIsNext(latestGame.data().xIsNext ?? true);
      } else {
        initializeGame();
      }
    });
    return () => unsubscribe();
  }, [user]);

  const initializeGame = async () => {
    const docRef = await addDoc(collection(db, 'games_tictactoe'), {
      board: Array(9).fill(null),
      xIsNext: true,
      createdAt: serverTimestamp()
    });
    setGameId(docRef.id);
  };

  const handleClick = async (i) => {
    if (!gameId || calculateWinner(board) || board[i]) return;
    const newBoard = board.slice();
    newBoard[i] = xIsNext ? 'X' : 'O';
    const gameRef = doc(db, 'games_tictactoe', gameId);
    await updateDoc(gameRef, { board: newBoard, xIsNext: !xIsNext });
  };

  const resetGame = async () => {
    await addDoc(collection(db, 'games_tictactoe'), {
      board: Array(9).fill(null),
      xIsNext: true,
      createdAt: serverTimestamp()
    });
  };

  const winner = calculateWinner(board);
  const isDraw = !winner && board.every(square => square !== null);
  const status = winner 
    ? `🎉 ¡Ganó ${winner}!` 
    : isDraw 
    ? '🤝 ¡Empate!' 
    : `Turno de: ${xIsNext ? '❌' : '⭕'}`;

  return (
    <div className="game-container">
      <h2 className="game-title">⭕ Tres en Línea</h2>
      <p className={`game-status ${winner ? 'winner' : ''}`}>{status}</p>

      <div className="game-board">
        {board.map((square, i) => (
          <button key={i} onClick={() => handleClick(i)} className="game-cell">
            {square === 'X' ? '❌' : square === 'O' ? '⭕' : ''}
          </button>
        ))}
      </div>

      <button onClick={resetGame} className="reset-game-btn">
        <RefreshCw size={22} />
        Nuevo Juego
      </button>
    </div>
  );
};

// ============================================
// JUEGO 2: Piedra, Papel, Tijeras
// ============================================
const RockPaperScissorsGame = ({ user, userProfile }) => {
  const [myChoice, setMyChoice] = useState(null);
  const [opponentChoice, setOpponentChoice] = useState(null);
  const [opponentName, setOpponentName] = useState('Rival');
  const [result, setResult] = useState(null);
  const [scores, setScores] = useState({ me: 0, opponent: 0 });
  const [waiting, setWaiting] = useState(false);

  const choices = [
    { id: 'rock', emoji: '🪨', name: 'Piedra' },
    { id: 'paper', emoji: '📄', name: 'Papel' },
    { id: 'scissors', emoji: '✂️', name: 'Tijeras' },
  ];

  useEffect(() => {
    if (!user) return;
    const gameRef = doc(db, 'games_rps', 'current');
    const unsubscribe = onSnapshot(gameRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        const players = data.players || {};
        const otherPlayerId = Object.keys(players).find(id => id !== user.uid);
        
        if (otherPlayerId && players[otherPlayerId]) {
          // Support both old format (string) and new format (object)
          const otherData = players[otherPlayerId];
          const otherChoice = typeof otherData === 'string' ? otherData : otherData.choice;
          const otherName = typeof otherData === 'object' ? otherData.name : 'Rival';
          
          setOpponentChoice(otherChoice);
          setOpponentName(otherName);
        }
        
        if (players[user.uid]) {
          const myData = players[user.uid];
          const myChoiceVal = typeof myData === 'string' ? myData : myData.choice;
          setMyChoice(myChoiceVal);
        }

        // Calcular resultado si ambos eligieron
        if (players[user.uid] && otherPlayerId && players[otherPlayerId]) {
          const myData = players[user.uid];
          const otherData = players[otherPlayerId];
          
          const mine = typeof myData === 'string' ? myData : myData.choice;
          const theirs = typeof otherData === 'string' ? otherData : otherData.choice;
          
          const res = getRPSResult(mine, theirs);
          setResult(res);
          if (res === 'win') setScores(s => ({ ...s, me: s.me + 1 }));
          if (res === 'lose') setScores(s => ({ ...s, opponent: s.opponent + 1 }));
          setWaiting(false);
        }
      }
    });
    return () => unsubscribe();
  }, [user]);

  const getRPSResult = (mine, theirs) => {
    if (mine === theirs) return 'draw';
    if (
      (mine === 'rock' && theirs === 'scissors') ||
      (mine === 'paper' && theirs === 'rock') ||
      (mine === 'scissors' && theirs === 'paper')
    ) return 'win';
    return 'lose';
  };

  const makeChoice = async (choice) => {
    setMyChoice(choice);
    setWaiting(true);
    setResult(null);
    setOpponentChoice(null);
    
    const gameRef = doc(db, 'games_rps', 'current');
    await setDoc(gameRef, {
      players: { 
        [user.uid]: {
          choice: choice,
          name: userProfile?.name || 'Jugador'
        } 
      },
      updatedAt: serverTimestamp()
    }, { merge: true });
  };

  const resetRound = async () => {
    setMyChoice(null);
    setOpponentChoice(null);
    setResult(null);
    setWaiting(false);
    const gameRef = doc(db, 'games_rps', 'current');
    await setDoc(gameRef, { players: {}, updatedAt: serverTimestamp() });
  };

  return (
    <div className="game-container">
      <h2 className="game-title">✂️ Piedra, Papel, Tijeras</h2>
      
      <div className="rps-scores">
        <div className="rps-score">
          <span className="score-label">Tú</span>
          <span className="score-number">{scores.me}</span>
        </div>
        <span className="score-vs">VS</span>
        <div className="rps-score">
          <span className="score-label">{opponentName}</span>
          <span className="score-number">{scores.opponent}</span>
        </div>
      </div>

      {!myChoice ? (
        <>
          <p className="game-instruction">¡Elige tu jugada!</p>
          <div className="rps-choices">
            {choices.map(c => (
              <button key={c.id} onClick={() => makeChoice(c.id)} className="rps-choice-btn">
                <span className="rps-emoji">{c.emoji}</span>
                <span className="rps-name">{c.name}</span>
              </button>
            ))}
          </div>
        </>
      ) : waiting ? (
        <div className="rps-waiting">
          <p>Elegiste: {choices.find(c => c.id === myChoice)?.emoji}</p>
          <p className="waiting-text">⏳ Esperando a {opponentName}...</p>
        </div>
      ) : result && (
        <div className="rps-result">
          <div className="rps-battle">
            <div className="rps-player">
              <span className="rps-big-emoji">{choices.find(c => c.id === myChoice)?.emoji}</span>
              <span>Tú</span>
            </div>
            <span className="vs-text">VS</span>
            <div className="rps-player">
              <span className="rps-big-emoji">{choices.find(c => c.id === opponentChoice)?.emoji}</span>
              <span>{opponentName}</span>
            </div>
          </div>
          <p className={`rps-result-text ${result}`}>
            {result === 'win' ? '🎉 ¡Ganaste!' : result === 'lose' ? '😢 Perdiste' : '🤝 ¡Empate!'}
          </p>
          <button onClick={resetRound} className="reset-game-btn">
            <RefreshCw size={20} />
            Otra Ronda
          </button>
        </div>
      )}
    </div>
  );
};

// ============================================
// JUEGO 3: Memoria (Parejas)
// ============================================
const MemoryGame = ({ user }) => {
  const emojis = ['🐶', '🐱', '🐼', '🦊', '🐰', '🐸', '🦁', '🐵'];
  const [cards, setCards] = useState([]);
  const [flipped, setFlipped] = useState([]);
  const [matched, setMatched] = useState([]);
  const [moves, setMoves] = useState(0);
  const [gameWon, setGameWon] = useState(false);

  useEffect(() => {
    initializeMemoryGame();
  }, []);

  const initializeMemoryGame = () => {
    const shuffled = [...emojis, ...emojis]
      .sort(() => Math.random() - 0.5)
      .map((emoji, index) => ({ id: index, emoji, isFlipped: false }));
    setCards(shuffled);
    setFlipped([]);
    setMatched([]);
    setMoves(0);
    setGameWon(false);
  };

  const handleCardClick = (id) => {
    if (flipped.length === 2) return;
    if (flipped.includes(id)) return;
    if (matched.includes(id)) return;

    const newFlipped = [...flipped, id];
    setFlipped(newFlipped);

    if (newFlipped.length === 2) {
      setMoves(m => m + 1);
      const [first, second] = newFlipped;
      if (cards[first].emoji === cards[second].emoji) {
        const newMatched = [...matched, first, second];
        setMatched(newMatched);
        setFlipped([]);
        if (newMatched.length === cards.length) {
          setGameWon(true);
        }
      } else {
        setTimeout(() => setFlipped([]), 1000);
      }
    }
  };

  return (
    <div className="game-container">
      <h2 className="game-title">🧠 Memoria</h2>
      <p className="game-status">Movimientos: {moves}</p>

      {gameWon ? (
        <div className="game-won">
          <span className="win-emoji">🎉</span>
          <p>¡Ganaste en {moves} movimientos!</p>
          <button onClick={initializeMemoryGame} className="reset-game-btn">
            <RefreshCw size={20} />
            Jugar de Nuevo
          </button>
        </div>
      ) : (
        <>
          <div className="memory-grid">
            {cards.map((card) => {
              const isFlippedOrMatched = flipped.includes(card.id) || matched.includes(card.id);
              return (
                <button
                  key={card.id}
                  onClick={() => handleCardClick(card.id)}
                  className={`memory-card ${isFlippedOrMatched ? 'flipped' : ''} ${matched.includes(card.id) ? 'matched' : ''}`}
                >
                  {isFlippedOrMatched ? card.emoji : '❓'}
                </button>
              );
            })}
          </div>
          <button onClick={initializeMemoryGame} className="reset-game-btn small">
            <RefreshCw size={18} />
            Reiniciar
          </button>
        </>
      )}
    </div>
  );
};

// ============================================
// JUEGO 4: Adivina el Número
// ============================================
const GuessNumberGame = ({ user }) => {
  const [secretNumber, setSecretNumber] = useState(null);
  const [guess, setGuess] = useState('');
  const [attempts, setAttempts] = useState([]);
  const [gameOver, setGameOver] = useState(false);
  const [isMyTurn, setIsMyTurn] = useState(false);

  useEffect(() => {
    if (!user) return;
    const gameRef = doc(db, 'games_guess', 'current');
    const unsubscribe = onSnapshot(gameRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.secretNumber && data.setter !== user.uid) {
          setSecretNumber(data.secretNumber);
          setIsMyTurn(true);
        }
        if (data.attempts) {
          setAttempts(data.attempts);
        }
        if (data.winner) {
          setGameOver(true);
        }
      }
    });
    return () => unsubscribe();
  }, [user]);

  const setNumber = async () => {
    const num = Math.floor(Math.random() * 100) + 1;
    const gameRef = doc(db, 'games_guess', 'current');
    await setDoc(gameRef, {
      secretNumber: num,
      setter: user.uid,
      attempts: [],
      winner: null,
      createdAt: serverTimestamp()
    });
    setSecretNumber(num);
    setIsMyTurn(false);
    setAttempts([]);
    setGameOver(false);
  };

  const makeGuess = async () => {
    if (!guess || !secretNumber) return;
    const num = parseInt(guess);
    const hint = num === secretNumber ? '🎉' : num < secretNumber ? '⬆️ Más alto' : '⬇️ Más bajo';
    const newAttempts = [...attempts, { number: num, hint, player: user.uid }];
    
    const gameRef = doc(db, 'games_guess', 'current');
    await updateDoc(gameRef, { 
      attempts: newAttempts,
      winner: num === secretNumber ? user.uid : null
    });
    
    if (num === secretNumber) {
      setGameOver(true);
    }
    setGuess('');
  };

  const resetGame = async () => {
    const gameRef = doc(db, 'games_guess', 'current');
    await setDoc(gameRef, { secretNumber: null, attempts: [], winner: null });
    setSecretNumber(null);
    setAttempts([]);
    setGameOver(false);
    setIsMyTurn(false);
  };

  return (
    <div className="game-container">
      <h2 className="game-title">🔢 Adivina el Número</h2>
      <p className="game-instruction">Número entre 1 y 100</p>

      {!secretNumber ? (
        <div className="guess-setup">
          <p>¿Quién piensa el número?</p>
          <button onClick={setNumber} className="guess-action-btn">
            🎲 Yo pongo el número (aleatorio)
          </button>
          <p className="or-text">o espera que el otro lo ponga</p>
        </div>
      ) : gameOver ? (
        <div className="game-won">
          <span className="win-emoji">🎉</span>
          <p>¡El número era {secretNumber}!</p>
          <p>Adivinado en {attempts.length} intentos</p>
          <button onClick={resetGame} className="reset-game-btn">
            <RefreshCw size={20} />
            Nuevo Juego
          </button>
        </div>
      ) : isMyTurn ? (
        <div className="guess-play">
          <div className="guess-attempts">
            {attempts.map((a, i) => (
              <div key={i} className="guess-attempt">
                <span className="attempt-number">{a.number}</span>
                <span className="attempt-hint">{a.hint}</span>
              </div>
            ))}
          </div>
          <div className="guess-input-group">
            <input
              type="number"
              min="1"
              max="100"
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
              placeholder="Tu número..."
              className="guess-input"
            />
            <button onClick={makeGuess} className="guess-submit-btn">
              Adivinar
            </button>
          </div>
        </div>
      ) : (
        <div className="guess-waiting">
          <p>🤫 El número está puesto</p>
          <p>Espera que el otro adivine...</p>
          <div className="guess-attempts">
            {attempts.map((a, i) => (
              <div key={i} className="guess-attempt">
                <span className="attempt-number">{a.number}</span>
                <span className="attempt-hint">{a.hint}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================
// JUEGO 5: Trivia Familiar
// ============================================
const TriviaGame = ({ user }) => {
  const questions = [
    { q: '¿Cuál es el mejor día para estar en familia?', options: ['Lunes', 'Domingo', 'Viernes', 'Todos'], correct: 3 },
    { q: '¿Qué significa "Te quiero"?', options: ['Tengo hambre', 'Eres especial', 'Buenas noches', 'Hola'], correct: 1 },
    { q: '¿Cuántos abrazos necesita una persona al día?', options: ['0', '4', '8', '¡Infinitos!'], correct: 3 },
    { q: '¿Qué es lo más importante en la vida?', options: ['El dinero', 'La fama', 'La familia', 'Los juegos'], correct: 2 },
    { q: '¿Cuál es la mejor medicina?', options: ['Pastillas', 'Risas', 'Dormir', 'Café'], correct: 1 },
    { q: '¿Qué hace más feliz a mamá/papá?', options: ['Regalos', 'Verte feliz', 'Dinero', 'Silencio'], correct: 1 },
    { q: '¿Cuál es el superpoder de la familia?', options: ['Volar', 'El amor', 'Fuerza', 'Velocidad'], correct: 1 },
    { q: '¿Qué nunca pasa de moda?', options: ['La ropa', 'Los celulares', 'El cariño', 'Los autos'], correct: 2 },
  ];

  const [currentQ, setCurrentQ] = useState(0);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [gameOver, setGameOver] = useState(false);

  const handleAnswer = (index) => {
    if (answered) return;
    setSelectedAnswer(index);
    setAnswered(true);
    if (index === questions[currentQ].correct) {
      setScore(s => s + 1);
    }
  };

  const nextQuestion = () => {
    if (currentQ < questions.length - 1) {
      setCurrentQ(c => c + 1);
      setAnswered(false);
      setSelectedAnswer(null);
    } else {
      setGameOver(true);
    }
  };

  const resetTrivia = () => {
    setCurrentQ(0);
    setScore(0);
    setAnswered(false);
    setSelectedAnswer(null);
    setGameOver(false);
  };

  if (gameOver) {
    const percentage = Math.round((score / questions.length) * 100);
    return (
      <div className="game-container">
        <h2 className="game-title">❓ Trivia Familiar</h2>
        <div className="trivia-result">
          <span className="trivia-score-emoji">
            {percentage >= 80 ? '🏆' : percentage >= 50 ? '⭐' : '💪'}
          </span>
          <p className="trivia-final-score">{score} de {questions.length}</p>
          <p className="trivia-percentage">{percentage}% correcto</p>
          <p className="trivia-message">
            {percentage >= 80 ? '¡Excelente! Conoces bien a tu familia' : 
             percentage >= 50 ? '¡Bien hecho! Sigue así' : 
             '¡A practicar más en familia!'}
          </p>
          <button onClick={resetTrivia} className="reset-game-btn">
            <RefreshCw size={20} />
            Jugar de Nuevo
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="game-container">
      <h2 className="game-title">❓ Trivia Familiar</h2>
      <div className="trivia-progress">
        <span>Pregunta {currentQ + 1} de {questions.length}</span>
        <span>Puntos: {score}</span>
      </div>

      <div className="trivia-question">
        <p>{questions[currentQ].q}</p>
      </div>

      <div className="trivia-options">
        {questions[currentQ].options.map((opt, i) => (
          <button
            key={i}
            onClick={() => handleAnswer(i)}
            className={`trivia-option ${answered ? (i === questions[currentQ].correct ? 'correct' : selectedAnswer === i ? 'wrong' : '') : ''}`}
            disabled={answered}
          >
            {opt}
          </button>
        ))}
      </div>

      {answered && (
        <button onClick={nextQuestion} className="trivia-next-btn">
          {currentQ < questions.length - 1 ? 'Siguiente →' : 'Ver Resultado'}
        </button>
      )}
    </div>
  );
};

// ============================================
// JUEGO 6: Emoji Match (Reacción Rápida)
// ============================================
const EmojiMatchGame = ({ user }) => {
  const allEmojis = ['😀', '😍', '🥳', '😎', '🤩', '😇', '🥰', '😋', '🤗', '😜', '🤪', '😂'];
  const [targetEmoji, setTargetEmoji] = useState('');
  const [options, setOptions] = useState([]);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [gameActive, setGameActive] = useState(false);
  const [highScore, setHighScore] = useState(0);

  useEffect(() => {
    let timer;
    if (gameActive && timeLeft > 0) {
      timer = setTimeout(() => setTimeLeft(t => t - 1), 1000);
    } else if (timeLeft === 0) {
      setGameActive(false);
      if (score > highScore) setHighScore(score);
    }
    return () => clearTimeout(timer);
  }, [gameActive, timeLeft, score, highScore]);

  const startGame = () => {
    setScore(0);
    setTimeLeft(30);
    setGameActive(true);
    generateRound();
  };

  const generateRound = () => {
    const shuffled = [...allEmojis].sort(() => Math.random() - 0.5);
    const target = shuffled[0];
    const opts = shuffled.slice(0, 6).sort(() => Math.random() - 0.5);
    setTargetEmoji(target);
    setOptions(opts);
  };

  const handleClick = (emoji) => {
    if (!gameActive) return;
    if (emoji === targetEmoji) {
      setScore(s => s + 1);
      generateRound();
    } else {
      setTimeLeft(t => Math.max(0, t - 2)); // Penalización
    }
  };

  return (
    <div className="game-container">
      <h2 className="game-title">⚡ Emoji Rápido</h2>
      
      {!gameActive && timeLeft === 30 ? (
        <div className="emoji-start">
          <p className="game-instruction">¡Encuentra el emoji correcto lo más rápido posible!</p>
          {highScore > 0 && <p className="high-score">Récord: {highScore} puntos</p>}
          <button onClick={startGame} className="start-game-btn">
            🚀 ¡Comenzar!
          </button>
        </div>
      ) : !gameActive ? (
        <div className="game-won">
          <span className="win-emoji">⏰</span>
          <p className="emoji-final-score">¡{score} puntos!</p>
          {score > highScore && <p className="new-record">🎉 ¡Nuevo récord!</p>}
          <button onClick={startGame} className="reset-game-btn">
            <RefreshCw size={20} />
            Jugar de Nuevo
          </button>
        </div>
      ) : (
        <>
          <div className="emoji-stats">
            <span className="emoji-timer">⏱️ {timeLeft}s</span>
            <span className="emoji-score">⭐ {score}</span>
          </div>

          <div className="emoji-target">
            <p>Encuentra:</p>
            <span className="target-emoji">{targetEmoji}</span>
          </div>

          <div className="emoji-options">
            {options.map((emoji, i) => (
              <button key={i} onClick={() => handleClick(emoji)} className="emoji-option-btn">
                {emoji}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

// ============================================
// COMPONENTE: Vista de Chat
// ============================================
const ChatView = ({ user, userProfile }) => {
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState(null);
  const messagesEndRef = useRef(null);
  const audioRef = useRef(new Audio());
  const [playingMsgId, setPlayingMsgId] = useState(null);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'chat'), orderBy('createdAt', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setMessages(msgs);
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    });
    return () => unsubscribe();
  }, [user]);

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim()) return;
    await addDoc(collection(db, 'chat'), {
      text: newMessage,
      type: 'text',
      sender: user.uid,
      senderName: userProfile?.name || 'Alguien',
      senderAvatar: userProfile?.avatar || '👤',
      createdAt: serverTimestamp()
    });
    setNewMessage('');
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks = [];
      
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = async () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.readAsDataURL(blob);
        reader.onloadend = async () => {
          await addDoc(collection(db, 'chat'), {
            audioUrl: reader.result,
            type: 'audio',
            sender: user.uid,
            senderName: userProfile?.name || 'Alguien',
            senderAvatar: userProfile?.avatar || '👤',
            createdAt: serverTimestamp()
          });
        };
        stream.getTracks().forEach(track => track.stop());
      };
      
      recorder.start();
      setMediaRecorder(recorder);
      setIsRecording(true);
    } catch (err) {
      console.error("Error mic:", err);
      alert("Permiso de micrófono denegado");
    }
  };

  const stopRecording = () => {
    if (mediaRecorder && isRecording) {
      mediaRecorder.stop();
      setIsRecording(false);
    }
  };

  const playAudio = (url, id) => {
    if (playingMsgId === id) {
      audioRef.current.pause();
      setPlayingMsgId(null);
    } else {
      audioRef.current.src = url;
      audioRef.current.play();
      setPlayingMsgId(id);
      audioRef.current.onended = () => setPlayingMsgId(null);
    }
  };

  const quickMessages = ['❤️ Te quiero', '🤗 Un abrazo', '💪 Ánimo', '😘 Besos'];

  return (
    <div className="chat-view">
      <div className="chat-header">
        <h2>💬 Mensajes de Cariño</h2>
      </div>
      
      <div className="chat-messages">
        {messages.length === 0 && (
          <div className="empty-state">
            <MessageCircle size={48} />
            <p>Aún no hay mensajes</p>
            <p>¡Envía el primero!</p>
          </div>
        )}
        {messages.map((msg) => {
          const isMe = msg.sender === user.uid;
          return (
            <div key={msg.id} className={`message ${isMe ? 'sent' : 'received'} ${msg.type === 'audio' ? 'audio-msg' : ''}`}>
              {!isMe && <span className="msg-avatar">{msg.senderAvatar}</span>}
              <div className="msg-content">
                {!isMe && <span className="msg-name">{msg.senderName}</span>}
                {msg.type === 'audio' ? (
                  <button onClick={() => playAudio(msg.audioUrl, msg.id)} className="audio-play-btn">
                    {playingMsgId === msg.id ? <Pause size={20} /> : <Play size={20} />}
                    <span>Nota de voz</span>
                  </button>
                ) : (
                  <p>{msg.text}</p>
                )}
                <span className="time">
                  {msg.createdAt?.toDate?.()?.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) || 'Ahora'}
                </span>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      <div className="quick-messages">
        {quickMessages.map((msg) => (
          <button key={msg} onClick={() => setNewMessage(msg)} className="quick-msg-btn">
            {msg}
          </button>
        ))}
      </div>

      <form onSubmit={sendMessage} className="chat-input-form">
        <button 
          type="button"
          onMouseDown={startRecording}
          onMouseUp={stopRecording}
          onTouchStart={startRecording}
          onTouchEnd={stopRecording}
          className={`mic-btn ${isRecording ? 'recording' : ''}`}
        >
          {isRecording ? <Square size={20} /> : <Mic size={20} />}
        </button>
        <input
          type="text"
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          placeholder={isRecording ? "Grabando..." : "Escribe algo bonito..."}
          disabled={isRecording}
        />
        <button type="submit" className="send-btn" disabled={isRecording}>
          <Send size={20} />
        </button>
      </form>
    </div>
  );
};

// ============================================
// COMPONENTE: Vista Home
// ============================================
const HomeView = ({ setTab, user, userProfile }) => {
  
  const startVideoCall = async () => {
    // 1. Registrar la llamada para notificar a otros
    try {
      await addDoc(collection(db, 'calls'), {
        caller: user.uid,
        callerName: userProfile?.name || 'Alguien',
        createdAt: serverTimestamp(),
        active: true
      });
    } catch (e) {
      console.error("Error al notificar llamada", e);
    }
    
    // 2. Abrir Jitsi
    window.open('https://meet.jit.si/no-me-extranes-familia', '_blank');
  };

  return (
    <div className="home-view">
      <div className="home-header">
        <div className="home-heart-container">
          <div className="home-heart-glow"></div>
          <Heart size={64} fill="currentColor" className="home-heart animate-heartbeat" />
        </div>
        <h1 className="home-title">Nuestra Conexión</h1>
        <p className="home-subtitle">Aunque estemos lejos, este espacio nos mantiene cerca.</p>
      </div>

      <MoodSelector user={user} userProfile={userProfile} />

      <div className="quick-actions">
        <button onClick={() => setTab('events')} className="quick-action-btn events">
          <Calendar size={28} />
          <span>Eventos</span>
        </button>
        <button onClick={() => setTab('games')} className="quick-action-btn games">
          <Gamepad2 size={28} />
          <span>Juegos</span>
        </button>
      </div>

      <PhotoOfTheDay user={user} />

      <button onClick={() => setTab('chat')} className="chat-big-btn">
        <MessageCircle size={28} />
        <span>Hablar Ahora</span>
      </button>

      <button onClick={startVideoCall} className="video-call-btn">
        <Video size={28} />
        <span>Videollamada</span>
      </button>
    </div>
  );
};

// ============================================
// COMPONENTE PRINCIPAL: App
// ============================================
export default function App() {
  const [user, setUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [activeTab, setActiveTab] = useState('home');
  const [loading, setLoading] = useState(true);
  const [allUsers, setAllUsers] = useState([]);
  const [showVideoCall, setShowVideoCall] = useState(false);
  const [activeConversationForCall, setActiveConversationForCall] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      if (u) {
        setUser(u);
      } else {
        try {
          await signInAnonymously(auth);
        } catch (error) {
          console.error('Error de autenticación:', error);
          setLoading(false);
        }
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;
    const unsubscribe = onSnapshot(doc(db, 'users', user.uid), (doc) => {
      setUserProfile(doc.exists() ? doc.data() : null);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [user]);

  // Obtener todos los usuarios para chats privados/grupales
  useEffect(() => {
    const q = query(collection(db, 'users'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const users = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setAllUsers(users);
    });
    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="loading-screen">
        <Heart size={60} fill="currentColor" className="loading-heart" />
        <p className="loading-text">Conectando corazones...</p>
      </div>
    );
  }

  if (!userProfile) {
    return <UserProfileSetup user={user} onProfileSaved={setUserProfile} />;
  }

  return (
    <div className="app-container">
      {user && <NotificationManager user={user} />}
      <main className="main-content">
        {activeTab === 'home' && <HomeView setTab={setActiveTab} user={user} userProfile={userProfile} />}
        {activeTab === 'events' && <EventsView user={user} userProfile={userProfile} />}
        {activeTab === 'games' && <GamesView user={user} userProfile={userProfile} />}
        {activeTab === 'chat' && <ChatLayout user={user} userProfile={userProfile} allUsers={allUsers} />}
      </main>

      {user && <HugButton user={user} userProfile={userProfile} />}

      <nav className="bottom-nav">
        <NavBtn icon={Home} label="Inicio" active={activeTab === 'home'} onClick={() => setActiveTab('home')} />
        <NavBtn icon={Calendar} label="Eventos" active={activeTab === 'events'} onClick={() => setActiveTab('events')} />
        <NavBtn icon={Gamepad2} label="Juegos" active={activeTab === 'games'} onClick={() => setActiveTab('games')} />
        <NavBtn icon={MessageCircle} label="Chat" active={activeTab === 'chat'} onClick={() => setActiveTab('chat')} />
      </nav>
    </div>
  );
}

const NavBtn = ({ icon: Icon, label, active, onClick }) => (
  <button onClick={onClick} className={`nav-btn ${active ? 'active' : ''}`}>
    <Icon size={active ? 24 : 22} />
    <span>{label}</span>
  </button>
);

function calculateWinner(squares) {
  const lines = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
  ];
  for (let i = 0; i < lines.length; i++) {
    const [a, b, c] = lines[i];
    if (squares[a] && squares[a] === squares[b] && squares[a] === squares[c]) {
      return squares[a];
    }
  }
  return null;
}
