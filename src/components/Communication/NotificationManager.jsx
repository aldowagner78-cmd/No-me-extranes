import React, { useState, useEffect, useRef } from 'react';
import { collection, query, orderBy, limit, onSnapshot, doc, where, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import { Bell } from 'lucide-react';

const NotificationManager = ({ user }) => {
  const [permission, setPermission] = useState(Notification.permission);
  const lastMsgRef = useRef(null);
  const lastHugRef = useRef(null);
  const lastCallRef = useRef(null);
  const audioRef = useRef(new Audio('/notification.mp3'));

  useEffect(() => {
    if (permission !== 'granted') return;

    // 1. Escuchar mensajes de todas las conversaciones
    const unsubConversations = [];
    
    const qConversations = query(
      collection(db, 'conversations'),
      where('participants', 'array-contains', user.uid)
    );

    const unsubMain = onSnapshot(qConversations, (snapshot) => {
      snapshot.docs.forEach(convDoc => {
        const qMessages = query(
          collection(db, 'conversations', convDoc.id, 'messages'),
          orderBy('createdAt', 'desc'),
          limit(1)
        );

        const unsub = onSnapshot(qMessages, (msgSnapshot) => {
          if (msgSnapshot.empty) return;
          const msg = msgSnapshot.docs[0].data();
          const msgId = msgSnapshot.docs[0].id;

          const key = `${convDoc.id}-${msgId}`;
          
          if (!lastMsgRef.current) {
            lastMsgRef.current = new Set([key]);
            return;
          }

          if (!lastMsgRef.current.has(key) && msg.sender !== user.uid) {
            lastMsgRef.current.add(key);
            
            if (document.hidden) {
              // Reproducir sonido
              audioRef.current.play().catch(e => console.log('Audio play failed:', e));
              
              // Mostrar notificación
              new Notification(`Mensaje de ${msg.senderName}`, {
                body: msg.type === 'audio' ? '🎤 Envió una nota de voz' : msg.text?.substring(0, 50) || 'Nuevo mensaje',
                icon: '/pwa-192x192.png',
                tag: 'chat',
                badge: '/pwa-192x192.png'
              });
              
              navigator.setAppBadge?.(1);
            }
          }
        });

        unsubConversations.push(unsub);
      });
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
          audioRef.current.play().catch(e => console.log('Audio play failed:', e));
          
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

      if (callId !== lastCallRef.current && call.caller !== user.uid && (now - callTime < 60000)) {
        lastCallRef.current = callId;
        
        audioRef.current.play().catch(e => console.log('Audio play failed:', e));
        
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
        navigator.clearAppBadge?.();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      unsubMain();
      unsubConversations.forEach(unsub => unsub());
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

export default NotificationManager;
