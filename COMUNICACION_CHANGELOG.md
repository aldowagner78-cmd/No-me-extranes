# Actualización de Comunicación - "No Me Extrañes"

## Cambios Implementados

### 1. Nuevos Componentes
Se han creado los siguientes componentes modulares:

- **ChatLayout.jsx**: Maneja la lista de conversaciones y navegación
- **ChatRoom.jsx**: Ventana de mensajes con todas las funcionalidades
- **VoiceRecorder.jsx**: Grabador de audio avanzado con preview
- **VideoCall.jsx**: Videollamada integrada con Jitsi
- **NotificationManager.jsx**: Sistema mejorado de notificaciones

### 2. Funcionalidades Nuevas

#### Chats Privados y Grupales
- Crear conversaciones privadas (1 a 1) o grupales (múltiples usuarios)
- Seleccionar participantes desde la lista de usuarios
- Lista de conversaciones con última actividad

#### Mensajes Mejorados
- Auto-borrado después de 48 horas
- Borrado local (solo para el usuario)
- Reacciones con emojis
- Responder/citar mensajes
- Vista previa de respuestas

#### Notas de Voz Avanzadas
- Grabar, pausar, reanudar
- Escuchar preview antes de enviar
- Almacenamiento en Firebase Storage
- Visualización de duración

#### Videollamada Integrada
- Iframe de Jitsi Meet dentro de la app
- Minimizar durante juegos
- Notificaciones de llamadas

#### Chat Flotante
- Se puede minimizar a una burbuja
- Visible mientras se juega
- Indicador de mensajes no leídos

### 3. Estructura de Firestore

#### Nueva colección: `conversations`
```javascript
{
  participants: [uid1, uid2, ...],
  type: 'private' | 'group',
  name: 'Nombre del grupo' (solo para grupos),
  lastMessage: 'Último mensaje...',
  updatedAt: timestamp,
  createdAt: timestamp
}
```

#### Subcolección: `conversations/{conversationId}/messages`
```javascript
{
  text: 'Mensaje...',
  type: 'text' | 'audio',
  audioUrl: 'https://...' (solo para audio),
  sender: uid,
  senderName: 'Nombre',
  senderAvatar: '😊',
  createdAt: timestamp,
  reactions: {
    uid1: ['❤️', '👍'],
    uid2: ['😂']
  },
  replyTo: {
    id: 'messageId',
    text: 'Mensaje original',
    senderName: 'Nombre'
  }
}
```

### 4. Configuración Adicional Requerida

#### Firebase Storage
Asegúrate de habilitar Firebase Storage en la consola de Firebase y configurar las reglas:

```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /voice-notes/{allPaths=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

#### Firestore Rules
Actualiza las reglas para incluir las nuevas colecciones:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

#### Archivo de Notificación
Agrega un archivo de sonido `notification.mp3` en la carpeta `public/` para las notificaciones de audio.

### 5. Dependencias
No se requieren dependencias adicionales. Todos los componentes usan:
- React (hooks existentes)
- Firebase (Firestore, Storage, Auth)
- lucide-react (iconos)

### 6. Uso

#### Iniciar un Chat
1. Ir a la pestaña "Chat"
2. Presionar el botón "+"
3. Seleccionar uno o más usuarios
4. Crear chat

#### Enviar Nota de Voz
1. Abrir una conversación
2. Presionar el botón del micrófono
3. Grabar (pausar/reanudar si es necesario)
4. Escuchar preview
5. Enviar

#### Reaccionar a Mensajes
1. Presionar el botón de emoji en un mensaje
2. Seleccionar un emoji
3. Se agregará a las reacciones

#### Responder a Mensajes
1. Presionar el botón de respuesta
2. Se mostrará un banner con el mensaje citado
3. Escribir la respuesta

#### Videollamada
1. Desde HomeView, presionar "Videollamada"
2. Se abrirá el componente integrado
3. Minimizar si es necesario
4. Cerrar cuando termine

### 7. Próximos Pasos
- Agregar soporte para enviar imágenes
- Implementar búsqueda en mensajes
- Agregar indicador de "escribiendo..."
- Mejorar notificaciones con service worker personalizado

### 8. Notas Importantes
- Los mensajes se borran automáticamente después de 48 horas
- El chat puede minimizarse y seguir visible durante juegos
- Las notificaciones solo funcionan si el usuario da permisos
- La videollamada usa Jitsi Meet (sin descargas necesarias)
