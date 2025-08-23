// Configuración Firebase
const firebaseConfig = {
  apiKey: "AIzaSyBRRcE2bJKtRIjiyFz47cBbJt97yE85DKk",
  authDomain: "worldapp-jz10.firebaseapp.com",
  projectId: "worldapp-jz10",
  storageBucket: "worldapp-jz10.firebasestorage.app",
  messagingSenderId: "304507201854",
  appId: "1:304507201854:web:4d0812a820a5b5b800246f"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.database();
const chatRef = db.ref("chat");
const typingRef = db.ref("typing");
const reactionsRef = db.ref("reactions");

// Variables globales
let username = localStorage.getItem("username") || "User" + Math.floor(Math.random() * 1000);
let isTyping = false;
let typingTimeout;
let replyingTo = null;
let isDarkMode = localStorage.getItem("theme") !== "light";
let typingUsers = new Set();
let lastMessageCount = 0;

// Elementos DOM - Cache para mejor rendimiento
const chatBox = document.getElementById("chat");
const input = document.getElementById("messageInput");
const form = document.getElementById("chatForm");

// Debounce utility
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

// Throttle utility
function throttle(func, limit) {
  let inThrottle;
  return function() {
    const args = arguments;
    const context = this;
    if (!inThrottle) {
      func.apply(context, args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  }
}

// Inicializar al cargar
document.addEventListener('DOMContentLoaded', () => {
  console.log('Inicializando app...');
  applyTheme();
  showSkeletonLoading();
  setTimeout(hideSkeletonLoading, 2000);
  setupTypingIndicator();
  setupSwipeGestures();
  setupAntiScreenshot();
  setupReactionsListener();
  setupMessageListener();
  
  // Verificar conexión a Firebase
  chatRef.once('value', (snapshot) => {
    console.log('Conectado a Firebase:', snapshot.exists());
  }).catch(error => {
    console.error('Error conectando a Firebase:', error);
    showNotification('Error de conexión a Firebase', 'error');
  });
});

// Sistema de temas optimizado
function applyTheme() {
  const body = document.body;
  body.classList.toggle('light-theme', !isDarkMode);
  body.classList.toggle('dark-theme', isDarkMode);
}

function toggleTheme(mode) {
  if (mode === 'light') {
    isDarkMode = false;
    localStorage.setItem("theme", "light");
    showNotification("Tema claro activado ☀️");
  } else if (mode === 'dark') {
    isDarkMode = true;
    localStorage.setItem("theme", "dark");
    showNotification("Tema oscuro activado 🌙");
  }
  applyTheme();
}

// Skeleton loading optimizado
function showSkeletonLoading() {
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < 5; i++) {
    const skeleton = document.createElement('div');
    skeleton.className = 'skeleton-message';
    skeleton.style.animationDelay = `${i * 0.2}s`;
    fragment.appendChild(skeleton);
  }
  chatBox.appendChild(fragment);
}

function hideSkeletonLoading() {
  const skeletons = document.querySelectorAll('.skeleton-message');
  skeletons.forEach(skeleton => {
    skeleton.style.animation = 'fadeOut 0.3s ease forwards';
    setTimeout(() => skeleton.remove(), 300);
  });
}

// Typing indicator mejorado y optimizado
function setupTypingIndicator() {
  const debouncedStopTyping = debounce(() => {
    if (isTyping) {
      isTyping = false;
      typingRef.child(username).remove();
    }
  }, 2000);

  input.addEventListener('input', () => {
    const value = input.value.trim();
    if (!isTyping && value) {
      isTyping = true;
      typingRef.child(username).set(Date.now());
    }
    debouncedStopTyping();
  });

  input.addEventListener('blur', () => {
    if (isTyping) {
      isTyping = false;
      typingRef.child(username).remove();
    }
  });
  
  // Escuchar usuarios escribiendo
  typingRef.on('child_added', (snapshot) => {
    const user = snapshot.key;
    if (user !== username && !typingUsers.has(user)) {
      typingUsers.add(user);
      showTypingIndicator(user);
    }
  });
  
  typingRef.on('child_removed', (snapshot) => {
    const user = snapshot.key;
    if (typingUsers.has(user)) {
      typingUsers.delete(user);
      hideTypingIndicator(user);
    }
  });
}

function showTypingIndicator(user) {
  if (document.getElementById(`typing-${user}`)) return;
  
  const indicator = document.createElement('div');
  indicator.className = 'typing-indicator';
  indicator.id = `typing-${user}`;
  indicator.innerHTML = `
    <span>${user} está escribiendo</span>
    <div class="typing-dots">
      <div class="typing-dot"></div>
      <div class="typing-dot"></div>
      <div class="typing-dot"></div>
    </div>
  `;
  
  chatBox.appendChild(indicator);
  chatBox.scrollTop = chatBox.scrollHeight;
}

function hideTypingIndicator(user) {
  const indicator = document.getElementById(`typing-${user}`);
  if (indicator) {
    indicator.style.animation = 'fadeOut 0.3s ease forwards';
    setTimeout(() => indicator.remove(), 300);
  }
}

// Gestos de swipe simplificados para mejor rendimiento
function setupSwipeGestures() {
  let startX, startY, currentMessage;
  
  chatBox.addEventListener('touchstart', (e) => {
    const message = e.target.closest('.chat-message');
    if (!message || message.classList.contains('own')) return;
    
    currentMessage = message;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
  }, { passive: true });
  
  chatBox.addEventListener('touchend', (e) => {
    if (!currentMessage) return;
    
    const deltaX = e.changedTouches[0].clientX - startX;
    const deltaY = Math.abs(e.changedTouches[0].clientY - startY);
    
    // Verificar swipe horizontal válido
    if (deltaX > 80 && deltaY < 50) {
      startReply(currentMessage.getAttribute('data-id'));
      if (navigator.vibrate) navigator.vibrate(50);
    }
    
    currentMessage = null;
  }, { passive: true });
}

// Sistema de respuestas optimizado
function startReply(messageId) {
  const messageElement = chatBox.querySelector(`[data-id='${messageId}']`);
  if (!messageElement) return;
  
  replyingTo = messageId;
  const messageText = messageElement.querySelector('.chat-text').textContent;
  const messageUser = messageElement.querySelector('.chat-user')?.textContent || 'Usuario';
  
  showReplyPreview(messageUser, messageText);
  input.focus();
}

function showReplyPreview(user, text) {
  let preview = document.querySelector('.reply-preview');
  if (!preview) {
    preview = document.createElement('div');
    preview.className = 'reply-preview';
    form.appendChild(preview);
  }
  
  const truncatedText = text.length > 40 ? text.substring(0, 40) + '...' : text;
  preview.innerHTML = `
    <div>💬 Respondiendo a ${user}: "${truncatedText}"</div>
    <span class="reply-close" onclick="cancelReply()">×</span>
  `;
  
  preview.classList.add('show');
}

function cancelReply() {
  replyingTo = null;
  const preview = document.querySelector('.reply-preview');
  if (preview) {
    preview.classList.remove('show');
    setTimeout(() => preview.remove(), 300);
  }
}

// Crear emoji flotante optimizado
function createFloatingEmoji(emoji, x, y) {
  const floatingEmoji = document.createElement('div');
  floatingEmoji.className = 'floating-emoji';
  floatingEmoji.textContent = emoji;
  floatingEmoji.style.left = `${x}px`;
  floatingEmoji.style.top = `${y}px`;
  
  document.body.appendChild(floatingEmoji);
  setTimeout(() => floatingEmoji.remove(), 2000);
}

// Anti-screenshot optimizado
function setupAntiScreenshot() {
  if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        document.body.style.filter = 'blur(10px)';
        setTimeout(() => {
          document.body.style.filter = '';
        }, 2000);
      }
    });
  }
}

// Mostrar notificación optimizada
function showNotification(message, type = 'info') {
  // Remover notificaciones anteriores
  const existingNotifications = document.querySelectorAll('.notification');
  existingNotifications.forEach(n => n.remove());
  
  const notification = document.createElement('div');
  notification.className = 'notification';
  notification.innerHTML = `
    <div style="font-weight: bold;">
      ${type === 'error' ? '⚠️' : '💬'} ${message}
    </div>
    <span class="notification-close" onclick="this.parentElement.remove()">×</span>
  `;
  
  document.body.appendChild(notification);
  
  setTimeout(() => {
    if (notification.parentElement) {
      notification.style.animation = 'slideOutRight 0.3s ease forwards';
      setTimeout(() => notification.remove(), 300);
    }
  }, 4000);
}

// Manejo de fotos optimizado
function openPhotoUpload() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.capture = 'environment';
  
  input.onchange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        showNotification("La imagen es muy grande (máx 5MB)", "error");
        return;
      }
      uploadTemporaryPhoto(file);
    }
  };
  
  input.click();
}

function uploadTemporaryPhoto(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    const imageData = e.target.result;
    const tempId = 'temp_photo_' + Date.now();
    showSendingPhoto(imageData, tempId);
    
    const messageData = {
      user: username,
      message: "📸 Foto temporal (30s)",
      timestamp: Date.now(),
      photoData: imageData,
      temporary: true,
      isPhoto: true
    };

    if (replyingTo) {
      messageData.replyTo = replyingTo;
      cancelReply();
    }

    const messageRef = chatRef.push(messageData);
    
    setTimeout(() => {
      messageRef.remove();
    }, 30000);

    setTimeout(() => {
      const tempElement = chatBox.querySelector(`[data-id='${tempId}']`);
      if (tempElement) tempElement.remove();
    }, 1000);

    showNotification("Foto temporal enviada (30s) 📸");
  };
  
  reader.readAsDataURL(file);
}

function showSendingPhoto(imageData, tempId) {
  const msgDiv = document.createElement("div");
  msgDiv.classList.add("chat-message", "own", "message-sending", "photo-message");
  msgDiv.setAttribute("data-id", tempId);
  
  const imgDiv = document.createElement("img");
  imgDiv.src = imageData;
  imgDiv.style.maxWidth = "200px";
  imgDiv.style.borderRadius = "12px";
  
  const textDiv = document.createElement("div");
  textDiv.classList.add("chat-text");
  textDiv.textContent = "📸 Enviando foto...";
  textDiv.style.fontSize = "12px";
  textDiv.style.marginTop = "8px";
  
  msgDiv.appendChild(imgDiv);
  msgDiv.appendChild(textDiv);
  chatBox.appendChild(msgDiv);
  
  limitMessages();
  chatBox.scrollTop = chatBox.scrollHeight;
}

// SISTEMA DE REACCIONES SIMPLIFICADO Y FUNCIONAL
function setupReactionsListener() {
  reactionsRef.on('value', (snapshot) => {
    const allReactions = snapshot.val() || {};
    
    // Limpiar todas las reacciones existentes
    document.querySelectorAll('.message-reactions-display').forEach(el => el.remove());
    
    // Procesar reacciones
    Object.keys(allReactions).forEach(key => {
      const reaction = allReactions[key];
      if (reaction && reaction.messageId && reaction.emoji && reaction.users) {
        updateSingleReaction(reaction.messageId, reaction.emoji, reaction.users);
      }
    });
  });
}

function updateSingleReaction(messageId, emoji, users) {
  const messageElement = chatBox.querySelector(`[data-id='${messageId}']`);
  if (!messageElement) return;

  const userCount = Object.keys(users).length;
  if (userCount === 0) return;

  let reactionsContainer = messageElement.querySelector('.message-reactions-display');
  if (!reactionsContainer) {
    reactionsContainer = document.createElement('div');
    reactionsContainer.className = 'message-reactions-display';
    messageElement.appendChild(reactionsContainer);
  }

  // Buscar si ya existe esta reacción
  let existingReaction = reactionsContainer.querySelector(`[data-emoji='${emoji}']`);
  if (!existingReaction) {
    existingReaction = document.createElement('div');
    existingReaction.className = 'reaction-item';
    existingReaction.setAttribute('data-emoji', emoji);
    existingReaction.onclick = () => toggleReaction(messageId, emoji);
    reactionsContainer.appendChild(existingReaction);
  }

  // Actualizar contenido y estilo
  const hasUserReacted = users[username] === true;
  existingReaction.className = hasUserReacted ? 'reaction-item user-reacted' : 'reaction-item';
  existingReaction.textContent = `${emoji} ${userCount}`;
}

function toggleReaction(messageId, emoji) {
  const reactionKey = `${messageId}_${emoji}`;
  const reactionRef = reactionsRef.child(reactionKey);
  
  reactionRef.once('value', (snapshot) => {
    const currentData = snapshot.val() || { 
      messageId: messageId, 
      emoji: emoji, 
      users: {} 
    };
    
    if (currentData.users && currentData.users[username]) {
      // Quitar reacción
      delete currentData.users[username];
      
      if (Object.keys(currentData.users).length === 0) {
        reactionRef.remove();
      } else {
        reactionRef.set(currentData);
      }
    } else {
      // Agregar reacción
      if (!currentData.users) currentData.users = {};
      currentData.users[username] = true;
      reactionRef.set(currentData);
      
      // Animación local
      const messageElement = chatBox.querySelector(`[data-id='${messageId}']`);
      if (messageElement) {
        const rect = messageElement.getBoundingClientRect();
        createFloatingEmoji(emoji, rect.left + rect.width / 2, rect.top);
      }
      
      if (navigator.vibrate) navigator.vibrate(100);
    }
  });
}

// Enviar mensaje optimizado
function sendMessage() {
  try {
    let msg = input.value.trim();
    if (!msg) return;

    console.log('Enviando mensaje:', msg);

    // Comandos
    if (msg.startsWith("!name ")) {
      const newName = msg.substring(6).trim();
      if (newName && newName.length <= 20) {
        username = newName;
        localStorage.setItem("username", username);
        showNotification("Tu nombre ahora es: " + username);
      }
      input.value = "";
      return;
    }

    if (msg === "!light") {
      toggleTheme('light');
      input.value = "";
      return;
    }

    if (msg === "!dark") {
      toggleTheme('dark');
      input.value = "";
      return;
    }

    if (msg === "!photo") {
      openPhotoUpload();
      input.value = "";
      return;
    }

    if (msg.startsWith("!temp ")) {
      msg = msg.substring(6).trim();
      if (msg) {
        sendTemporaryMessage(msg);
      }
      input.value = "";
      return;
    }

    // Filtrado mejorado
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const phoneRegex = /\+?\d{7,}/g;
    if (urlRegex.test(msg) || phoneRegex.test(msg)) {
      showNotification("No se permiten URLs ni números de teléfono.", "error");
      input.value = "";
      return;
    }

    // Límite de caracteres
    if (msg.length > 500) {
      showNotification("El mensaje es muy largo (máx 500 caracteres)", "error");
      return;
    }

    // Crear mensaje
    const tempId = 'temp_' + Date.now();
    showSendingMessage(msg, tempId);

    const messageData = {
      user: username,
      message: msg,
      timestamp: Date.now()
    };

    if (replyingTo) {
      messageData.replyTo = replyingTo;
      cancelReply();
    }

    chatRef.push(messageData).then(() => {
      console.log('Mensaje enviado exitosamente');
      const tempElement = chatBox.querySelector(`[data-id='${tempId}']`);
      if (tempElement) tempElement.remove();
    }).catch(error => {
      console.error('Error enviando mensaje:', error);
      showNotification('Error enviando mensaje', 'error');
      const tempElement = chatBox.querySelector(`[data-id='${tempId}']`);
      if (tempElement) tempElement.remove();
    });

    input.value = "";
    
    if (isTyping) {
      isTyping = false;
      typingRef.child(username).remove();
    }
  } catch (error) {
    console.error('Error en sendMessage:', error);
    showNotification('Error interno', 'error');
  }
}

// Mensaje temporal optimizado
function sendTemporaryMessage(msg) {
  if (msg.length > 200) {
    showNotification("Mensaje temporal muy largo (máx 200 caracteres)", "error");
    return;
  }

  const messageRef = chatRef.push({
    user: username,
    message: `⏱️ ${msg}`,
    timestamp: Date.now(),
    temporary: true
  });

  setTimeout(() => {
    messageRef.remove();
  }, 30000);

  showNotification("Mensaje temporal enviado (30s)");
}

// Mostrar mensaje enviándose optimizado
function showSendingMessage(text, tempId) {
  const msgDiv = document.createElement("div");
  msgDiv.classList.add("chat-message", "own", "message-sending");
  msgDiv.setAttribute("data-id", tempId);
  
  const textDiv = document.createElement("div");
  textDiv.classList.add("chat-text");
  textDiv.textContent = text;
  
  msgDiv.appendChild(textDiv);
  chatBox.appendChild(msgDiv);
  
  limitMessages();
  chatBox.scrollTop = chatBox.scrollHeight;
}

// Botones de reacciones ARREGLADOS - version funcional
function addReactionButtons(msgDiv, msgId) {
  if (msgDiv.classList.contains('own')) return;
  
  const reactionsDiv = document.createElement('div');
  reactionsDiv.className = 'message-reactions';
  
  const reactions = ['❤️', '😂', '👍', '😮'];
  reactions.forEach(emoji => {
    const btn = document.createElement('button');
    btn.className = 'reaction-btn';
    btn.textContent = emoji;
    btn.onclick = (e) => {
      e.stopPropagation();
      toggleReaction(msgId, emoji);
      console.log('Reacción clickeada:', emoji, msgId); // Debug
    };
    reactionsDiv.appendChild(btn);
  });
  
  msgDiv.appendChild(reactionsDiv);
  
  // Para móvil - mostrar al tocar el mensaje
  msgDiv.addEventListener('touchstart', () => {
    msgDiv.classList.add('show-reactions');
    setTimeout(() => {
      msgDiv.classList.remove('show-reactions');
    }, 3000);
  });
}

// Event listeners optimizados
form.addEventListener("submit", (e) => {
  e.preventDefault();
  e.stopPropagation();
  sendMessage();
  return false;
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && replyingTo) {
    cancelReply();
  }
});

// Configurar listener de mensajes separado para mejor rendimiento
function setupMessageListener() {
  chatRef.on("child_added", (snapshot) => {
    try {
      const msg = snapshot.val();
      const msgId = snapshot.key;

      console.log('Nuevo mensaje recibido:', msg);
      createMessageElement(msg, msgId);
    } catch (error) {
      console.error('Error mostrando mensaje:', error);
    }
  });

  chatRef.on("child_removed", (snapshot) => {
    const msgId = snapshot.key;
    const msgElement = chatBox.querySelector(`[data-id='${msgId}']`);
    if (msgElement) {
      msgElement.style.animation = "slideOut 0.3s ease forwards";
      setTimeout(() => {
        if (msgElement.parentNode) {
          msgElement.remove();
        }
      }, 300);
    }
  });
}

// Crear elemento de mensaje optimizado
function createMessageElement(msg, msgId) {
  const msgDiv = document.createElement("div");
  msgDiv.classList.add("chat-message", msg.user === username ? "own" : "other", "new-message");
  msgDiv.setAttribute("data-id", msgId);

  if (msg.isPhoto) {
    msgDiv.classList.add("photo-message");
  }

  // Reply indicator
  if (msg.replyTo) {
    const originalMsg = chatBox.querySelector(`[data-id='${msg.replyTo}']`);
    if (originalMsg) {
      const replyDiv = document.createElement("div");
      replyDiv.classList.add("message-reply");
      const originalText = originalMsg.querySelector('.chat-text').textContent;
      const originalUser = originalMsg.querySelector('.chat-user')?.textContent || 'Usuario';
      const truncatedText = originalText.length > 30 ? originalText.substring(0, 30) + '...' : originalText;
      replyDiv.textContent = `↳ ${originalUser}: ${truncatedText}`;
      msgDiv.appendChild(replyDiv);
    }
  }

  // Nombre (solo para otros)
  if (msg.user !== username) {
    const nameDiv = document.createElement("div");
    nameDiv.classList.add("chat-user");
    nameDiv.textContent = msg.user;
    nameDiv.style.fontSize = "12px";
    nameDiv.style.opacity = "0.7";
    nameDiv.style.marginBottom = "4px";
    msgDiv.appendChild(nameDiv);
  }

  // Contenido del mensaje
  if (msg.isPhoto && msg.photoData) {
    const imgDiv = document.createElement("img");
    imgDiv.src = msg.photoData;
    imgDiv.style.maxWidth = "200px";
    imgDiv.style.borderRadius = "12px";
    imgDiv.style.cursor = "pointer";
    imgDiv.onclick = () => showPhotoModal(msg.photoData);
    imgDiv.loading = "lazy"; // Lazy loading para mejor rendimiento
    msgDiv.appendChild(imgDiv);
    
    const textDiv = document.createElement("div");
    textDiv.classList.add("chat-text");
    textDiv.textContent = msg.message;
    textDiv.style.fontSize = "12px";
    textDiv.style.marginTop = "8px";
    msgDiv.appendChild(textDiv);
  } else {
    const textDiv = document.createElement("div");
    textDiv.classList.add("chat-text");
    textDiv.textContent = msg.message;
    msgDiv.appendChild(textDiv);
  }

  // Swipe indicator y botones de reacción (solo para otros)
  if (msg.user !== username) {
    const swipeIndicator = document.createElement("div");
    swipeIndicator.className = "swipe-reply-indicator";
    swipeIndicator.textContent = "💬";
    msgDiv.appendChild(swipeIndicator);
    
    addReactionButtons(msgDiv, msgId);
  } else {
    // Long press para eliminar (solo propios)
    setupLongPressDelete(msgDiv, msgId);
  }

  chatBox.appendChild(msgDiv);
  limitMessages();
  
  requestAnimationFrame(() => {
    chatBox.scrollTop = chatBox.scrollHeight;
  });

  setTimeout(() => {
    msgDiv.classList.remove("new-message");
  }, 300);

  // Vibración y notificación para mensajes de otros
  if (msg.user !== username) {
    if (navigator.vibrate) navigator.vibrate(50);
    
    if (document.hidden) {
      showNotification(`${msg.user}: ${msg.message.substring(0, 50)}${msg.message.length > 50 ? '...' : ''}`);
    }
  }
}

// Setup long press simplificado para móviles
function setupLongPressDelete(msgDiv, msgId) {
  // Click con shift para escritorio
  msgDiv.addEventListener("click", (e) => {
    if (e.shiftKey) {
      showDeleteOverlay(msgId);
    }
  });

  // Simplificar long press para móvil - sin animaciones complejas
  let pressTimer;
  
  const startPress = (e) => {
    pressTimer = setTimeout(() => {
      showDeleteOverlay(msgId);
      if (navigator.vibrate) navigator.vibrate(200);
    }, 2000); // Reducir tiempo a 2 segundos
  };
  
  const endPress = () => {
    if (pressTimer) {
      clearTimeout(pressTimer);
      pressTimer = null;
    }
  };
  
  msgDiv.addEventListener("touchstart", startPress, { passive: true });
  msgDiv.addEventListener("touchend", endPress, { passive: true });
  msgDiv.addEventListener("touchmove", endPress, { passive: true });
}

// Modal para ver fotos optimizado
function showPhotoModal(imageSrc) {
  const modal = document.createElement("div");
  modal.className = "photo-modal";
  modal.innerHTML = `
    <div class="photo-modal-content">
      <img src="${imageSrc}" alt="Foto temporal" loading="lazy">
      <button class="photo-modal-close" onclick="this.closest('.photo-modal').remove()">×</button>
    </div>
  `;
  
  modal.addEventListener("click", (e) => {
    if (e.target === modal) {
      modal.remove();
    }
  });
  
  document.body.appendChild(modal);
  
  // Cerrar con Escape
  const handleEsc = (e) => {
    if (e.key === 'Escape') {
      modal.remove();
      document.removeEventListener('keydown', handleEsc);
    }
  };
  document.addEventListener('keydown', handleEsc);
}

// Función para mostrar overlay de eliminación optimizada
function showDeleteOverlay(msgId) {
  const overlay = document.createElement("div");
  overlay.className = "delete-overlay";
  
  const deleteButton = document.createElement("div");
  deleteButton.className = "delete-button-container";
  deleteButton.innerHTML = `
    <span class="delete-icon">🗑️</span>
    <span>Eliminar mensaje</span>
  `;
  
  deleteButton.addEventListener("click", () => {
    chatRef.child(msgId).remove();
    overlay.remove();
    if (navigator.vibrate) navigator.vibrate(200);
  });
  
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) {
      overlay.remove();
    }
  });
  
  const handleEsc = (e) => {
    if (e.key === "Escape") {
      overlay.remove();
      document.removeEventListener("keydown", handleEsc);
    }
  };
  document.addEventListener("keydown", handleEsc);
  
  overlay.appendChild(deleteButton);
  document.body.appendChild(overlay);
}

// Limitar mensajes - volver a 10 como original
function limitMessages() {
  const messages = chatBox.querySelectorAll('.chat-message:not(.skeleton-message)');
  const maxMessages = 10; // Volver al original
  
  if (messages.length > maxMessages) {
    const messagesToRemove = messages.length - maxMessages;
    
    for (let i = 0; i < messagesToRemove; i++) {
      const message = messages[i];
      if (message.parentNode) {
        message.remove(); // Eliminar inmediatamente sin animación para mejor rendimiento
      }
    }
  }
}

// Hacer funciones globales para acceso desde HTML
window.cancelReply = cancelReply;
window.showDeleteOverlay = showDeleteOverlay;

// Performance monitoring
function logPerformance() {
  if (performance.memory) {
    console.log('Memory usage:', {
      used: Math.round(performance.memory.usedJSHeapSize / 1024 / 1024) + 'MB',
      total: Math.round(performance.memory.totalJSHeapSize / 1024 / 1024) + 'MB',
      limit: Math.round(performance.memory.jsHeapSizeLimit / 1024 / 1024) + 'MB'
    });
  }
}

// Cleanup function para prevenir memory leaks
function cleanup() {
  // Limpiar event listeners
  typingRef.off();
  chatRef.off();
  reactionsRef.off();
  
  // Limpiar timers
  if (typingTimeout) clearTimeout(typingTimeout);
}

// Cleanup al cerrar la página
window.addEventListener('beforeunload', cleanup);

// Log performance cada 5 minutos en desarrollo
if (console && typeof console.log === 'function') {
  setInterval(logPerformance, 300000);
}