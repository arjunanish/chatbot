import { createContext, useContext, useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { logoutUser } from '../api/login';

const defaultSocketContext = {
  socket: null,
  connected: false,
  newOrderAlert: null,
  dismissAlert: () => {}
};

const SocketContext = createContext(defaultSocketContext);

const getBackendSocketUrl = () => {
  const socketUrl = (import.meta.env.VITE_SOCKET_URL || '').trim().replace(/\/+$/, '');
  if (socketUrl) {
    return socketUrl;
  }
  const apiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
  if (apiUrl) {
    return apiUrl.replace(/\/api$/, '');
  }
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return `http://${window.location.hostname}:5000`;
  }
  return typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5000';
};

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [newOrderAlert, setNewOrderAlert] = useState(null);
  const socketRef = useRef(null);
  const { isAuthenticated, user } = useAuth();

  useEffect(() => {
    const backendUrl = getBackendSocketUrl();

    if (!socketRef.current) {
      socketRef.current = io(backendUrl, {
        withCredentials: true,
        autoConnect: false,
        auth: {
          tabSessionId: sessionStorage.getItem('tabSessionId') || ''
        },
        transports: ['websocket', 'polling']
      });
    }

    const socketInstance = socketRef.current;

    const handleConnect = () => {
      console.log('🟢 Socket connected to backend at', backendUrl);
      setConnected(true);
      if (user?.restaurantId) {
        socketInstance.emit('join_restaurant', user.restaurantId);
      }
    };

    const handleDisconnect = () => {
      console.log('🔴 Socket disconnected');
      setConnected(false);
    };

    const handleConnectError = (err) => {
      console.warn('⚠️ Socket connection error:', err.message);
      setConnected(false);
    };

    const handleOrderCreated = async (order) => {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          if (ctx.state === 'suspended') {
            await ctx.resume();
          }
          const playTone = (freq, startOffset, duration) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
            gain.gain.setValueAtTime(0.25, ctx.currentTime + startOffset);
            gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + startOffset + duration);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime + startOffset);
            osc.stop(ctx.currentTime + startOffset + duration);
          };
          // Pleasant two-tone notification chime (D5 -> A5)
          playTone(587.33, 0, 0.22);
          playTone(880.0, 0.18, 0.35);
        }
      } catch (e) {
        // Audio autoplay policy fallback
      }

      setNewOrderAlert(order);
      setTimeout(() => setNewOrderAlert(null), 10000);
      window.dispatchEvent(new CustomEvent('order_sync', { detail: order }));
    };

    const handleOrderStatusUpdated = (order) => {
      window.dispatchEvent(new CustomEvent('order_status_sync', { detail: order }));
      window.dispatchEvent(new CustomEvent('order_sync', { detail: order }));
    };

    const handleBotStatusUpdated = (payload) => {
      window.dispatchEvent(new CustomEvent('bot_status_sync', { detail: payload }));
    };

    const handleAccountDeactivated = async () => {
      try {
        await logoutUser();
      } catch (e) {
        // Ignore cleanup errors
      }
      window.location.href = '/login?reason=deactivated';
    };

    socketInstance.on('connect', handleConnect);
    socketInstance.on('disconnect', handleDisconnect);
    socketInstance.on('connect_error', handleConnectError);
    socketInstance.on('order:created', handleOrderCreated);
    socketInstance.on('order:status_updated', handleOrderStatusUpdated);
    socketInstance.on('restaurant:bot_status_updated', handleBotStatusUpdated);
    socketInstance.on('account:deactivated', handleAccountDeactivated);

    setSocket(socketInstance);

    if (isAuthenticated) {
      socketInstance.auth = {
        tabSessionId: sessionStorage.getItem('tabSessionId') || ''
      };
      if (!socketInstance.connected) {
        socketInstance.connect();
      } else if (user?.restaurantId) {
        socketInstance.emit('join_restaurant', user.restaurantId);
      }
    } else if (socketInstance.connected) {
      socketInstance.disconnect();
      setConnected(false);
    }

    return () => {
      socketInstance.off('connect', handleConnect);
      socketInstance.off('disconnect', handleDisconnect);
      socketInstance.off('connect_error', handleConnectError);
      socketInstance.off('order:created', handleOrderCreated);
      socketInstance.off('order:status_updated', handleOrderStatusUpdated);
      socketInstance.off('restaurant:bot_status_updated', handleBotStatusUpdated);
      socketInstance.off('account:deactivated', handleAccountDeactivated);
    };
  }, [isAuthenticated, user?.restaurantId]);

  useEffect(() => {
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, []);

  return (
    <SocketContext.Provider
      value={{
        socket,
        connected,
        newOrderAlert,
        dismissAlert: () => setNewOrderAlert(null)
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => useContext(SocketContext) || defaultSocketContext;
