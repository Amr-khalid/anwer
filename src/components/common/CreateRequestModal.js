// Professional 3-Step Request Publishing Flow (Matching Web Version mapapp)
// Governed by AGENTS.md & GEMINI.md - 48dp Touch Targets, Zero Hardcoded Strings, Zero Emojis, Zero Raw Colors

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Platform,
  Image,
} from 'react-native';
import { colors as defaultColors } from '../../theme/colors';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useTheme } from '../../context/ThemeContext';
import { useLocalization } from '../../context/LocalizationContext';
import { useAuth } from '../../context/AuthContext';
import { RealMapView } from './RealMapView';
import { VoiceWaveform } from './VoiceWaveform';
import { requestService } from '../../services/requestService';
import { geocodingService } from '../../services/geocodingService';
import { audioService, isPlayableAudioUri } from '../../utils/audioPlayer';
import { analyzeServiceRequest } from '../../ai/localAssistantBrain';
import {
  SERVICE_CATEGORIES,
  normalizeMainCategory,
  getCategoryEntry,
  getSubServicesForCategory,
} from '../../constants/serviceCatalog';
import {
  compressImage,
  speakText,
  stopSpeaking,
  startSpeechRecognition,
  getSmartTranscription,
  extractVoiceNoteText,
} from '../../utils/mediaUtils';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Check,
  MapPin,
  Mic,
  Camera,
  Trash2,
  Clock,
  ShieldCheck,
  Navigation,
  DollarSign,
  Car,
  Wrench,
  Truck,
  Package,
  Activity,
  ShoppingBag,
  Layers,
  AlertCircle,
  Zap,
  Volume2,
  VolumeX,
  Plus,
  Play,
  Pause,
  Cpu,
} from 'lucide-react-native';

const stepBadgeDim = 28;
const iconWrapDim = 32;
const switchTrackH = 24;
const switchKnobDim = 20;
const pinOffset = 28;
const mapPreviewHeight = 220;
const locateArrowBtnDim = 48;

const calcDistanceMeters = (ptA, ptB) => {
  if (!Array.isArray(ptA) || !Array.isArray(ptB)) return 0;
  const R = 6371000;
  const dLat = ((ptB[0] - ptA[0]) * Math.PI) / 180;
  const dLng = ((ptB[1] - ptA[1]) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((ptA[0] * Math.PI) / 180) *
      Math.cos((ptB[0] * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const calcBearingToTargetDeg = (fromCoords, toCoords) => {
  if (!Array.isArray(fromCoords) || !Array.isArray(toCoords)) return 0;
  const dLat = toCoords[0] - fromCoords[0];
  const dLng = (toCoords[1] - fromCoords[1]) * Math.cos(((fromCoords[0] || 0) * Math.PI) / 180);
  if (Math.abs(dLat) < 1e-7 && Math.abs(dLng) < 1e-7) return 0;
  return (Math.atan2(dLng, dLat) * 180) / Math.PI;
};

const CATEGORIES_DATA = SERVICE_CATEGORIES.map((c) => ({
  id: c.id,
  labelKey: c.shortLabelKey,
  fullLabelKey: c.labelKey,
  icon: c.icon,
  subServices: c.subServices,
}));

const URGENCY_TIERS = [
  { id: 'immediate', labelKey: 'publishRequest.urgencyImmediate' },
  { id: 'today', labelKey: 'publishRequest.urgencyToday' },
  { id: 'scheduled', labelKey: 'publishRequest.urgencyScheduled' },
];

export const CreateRequestModal = ({
  visible,
  onClose,
  onRequestCreated,
  initialCategory = 'roadside_emergencies',
  initialLocation = [31.1107, 30.9388], // Kafr El-Sheikh [lat, lng]
  prefillData = null,
}) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t, isRTL, locale } = useLocalization();
  const { user } = useAuth();

  // Multi-step State (1: Details, 2: Location, 3: Budget & Contact)
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [smartAnalyzeFeedback, setSmartAnalyzeFeedback] = useState('');

  // Step 1: Details
  const [category, setCategory] = useState(normalizeMainCategory(initialCategory));
  const [subService, setSubService] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [hasVoiceNote, setHasVoiceNote] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [voiceDuration, setVoiceDuration] = useState(0);
  const [attachedPhotos, setAttachedPhotos] = useState([]);
  const [isCompressing, setIsCompressing] = useState(false);
  const [voiceTranscription, setVoiceTranscription] = useState('');
  const [isTranscribingVoice, setIsTranscribingVoice] = useState(false);
  const [recordedVoiceUri, setRecordedVoiceUri] = useState('');
  const voiceExtractJobRef = useRef(0);
  const [recognitionInstance, setRecognitionInstance] = useState(null);
  const [isSpeakingDescription, setIsSpeakingDescription] = useState(false);
  const [isPlayingVoicePreview, setIsPlayingVoicePreview] = useState(false);
  const [previewCurrentTime, setPreviewCurrentTime] = useState(0);
  const [previewDuration, setPreviewDuration] = useState(0);

  // Step 2: Location
  const [coordinates, setCoordinates] = useState(initialLocation);
  const [myGpsLocation, setMyGpsLocation] = useState(initialLocation);
  const [flyToLocation, setFlyToLocation] = useState(null);
  const [addressName, setAddressName] = useState(t('defaultAddress'));
  const [gpsVerified, setGpsVerified] = useState(false);
  const [isLocatingGps, setIsLocatingGps] = useState(false);
  const [isResolvingAddress, setIsResolvingAddress] = useState(false);
  const hasManualPinRef = useRef(false);
  const reverseGeocodeTimerRef = useRef(null);
  const geocodeRequestIdRef = useRef(0);

  // Step 3: Budget & Contact
  const [urgency, setUrgency] = useState('immediate');
  const [budgetMin, setBudgetMin] = useState('100');
  const [budgetMax, setBudgetMax] = useState('250');
  const [requesterName, setRequesterName] = useState(user?.name || '');
  const [requesterPhone, setRequesterPhone] = useState(user?.phone || '');
  const [allowRoutePreview, setAllowRoutePreview] = useState(true);

  // Synchronize user info, initial category, and Smart Assistant prefillData
  useEffect(() => {
    if (user?.name) setRequesterName(user.name);
    if (user?.phone) setRequesterPhone(user.phone);
  }, [user]);

  useEffect(() => {
    if (visible && prefillData) {
      if (prefillData.category) setCategory(normalizeMainCategory(prefillData.category));
      if (prefillData.subService !== undefined) setSubService(prefillData.subService || '');
      if (prefillData.title) setTitle(prefillData.title);
      if (prefillData.description) setDescription(prefillData.description);
      if (prefillData.urgency) setUrgency(prefillData.urgency);
      if (prefillData.budgetMin) setBudgetMin(String(prefillData.budgetMin));
      if (prefillData.budgetMax) setBudgetMax(String(prefillData.budgetMax));
      setSmartAnalyzeFeedback(t('assistant.smartAnalyzeApplied'));
    } else if (!visible) {
      setSmartAnalyzeFeedback('');
    }
  }, [visible, prefillData, t]);

  useEffect(() => {
    if (initialCategory && !prefillData) {
      setCategory(normalizeMainCategory(initialCategory));
    }
  }, [initialCategory, prefillData]);

  // Voice note recording timer simulator
  useEffect(() => {
    let timer;
    if (isRecording) {
      timer = setInterval(() => {
        setVoiceDuration((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isRecording]);

  // Start audio recording
  const handleStartRecording = async () => {
    voiceExtractJobRef.current += 1;
    setIsTranscribingVoice(false);
    setIsRecording(true);
    setVoiceDuration(0);
    setRecordedVoiceUri('');
    setVoiceTranscription('');
    try {
      await audioService.startRecording();
    } catch (err) {
      console.warn('Real microphone recording issue (fallback to STT):', err);
    }
    const rec = startSpeechRecognition(
      (fullTranscript) => {
        setVoiceTranscription(fullTranscript);
      },
      null,
      null,
      { locale }
    );
    setRecognitionInstance(rec);
  };

  // Stop & save audio recording
  const handleStopRecording = async () => {
    setIsRecording(false);
    setHasVoiceNote(true);
    const activeRec = recognitionInstance;
    setRecognitionInstance(null);
    const jobId = ++voiceExtractJobRef.current;

    const flushSttPromise = activeRec?.stopAndFlush
      ? activeRec.stopAndFlush(700)
      : Promise.resolve(activeRec?.getTranscript ? activeRec.getTranscript() : '');

    if (activeRec && !activeRec.stopAndFlush) {
      activeRec.stop();
    }

    try {
      const [audioResult, flushedTranscript] = await Promise.all([
        audioService.stopRecording().catch((err) => {
          console.warn('Real audio recording stop issue:', err);
          return {};
        }),
        flushSttPromise.catch(() => ''),
      ]);

      if (audioResult?.audioUri) setRecordedVoiceUri(audioResult.audioUri);
      if (audioResult?.duration) {
        setVoiceDuration(audioResult.duration);
        setPreviewDuration(audioResult.duration);
      }

      const cleanLive = flushedTranscript ? flushedTranscript.trim() : '';
      if (cleanLive) {
        setVoiceTranscription(cleanLive);
      } else if (audioResult?.audioUri) {
        // Live STT did not capture words -> run real Whisper AI on the recorded audio itself
        setIsTranscribingVoice(true);
        extractVoiceNoteText({
          audioUri: audioResult.audioUri,
          durationSec: audioResult.duration || 0,
          locale,
        })
          .then((res) => {
            if (jobId !== voiceExtractJobRef.current) return;
            if (res?.text) {
              setVoiceTranscription(res.text);
            }
          })
          .catch(() => {})
          .finally(() => {
            if (jobId === voiceExtractJobRef.current) {
              setIsTranscribingVoice(false);
            }
          });
      }
    } catch (err) {
      console.warn('Real audio recording stop issue:', err);
    }
  };

  // Cancel & discard audio recording
  const handleCancelRecording = () => {
    setIsRecording(false);
    audioService.cancelRecording();
    if (recognitionInstance) {
      recognitionInstance.stop();
      setRecognitionInstance(null);
    }
    setVoiceDuration(0);
    setRecordedVoiceUri('');
    setPreviewCurrentTime(0);
  };

  // Delete already recorded voice note
  const handleDeleteVoiceNote = () => {
    voiceExtractJobRef.current += 1;
    setIsTranscribingVoice(false);
    audioService.stop();
    audioService.cancelRecording();
    setHasVoiceNote(false);
    setRecordedVoiceUri('');
    setVoiceDuration(0);
    setPreviewDuration(0);
    setPreviewCurrentTime(0);
    setVoiceTranscription('');
    if (isPlayingVoicePreview) {
      stopSpeaking();
      setIsPlayingVoicePreview(false);
    }
  };

  // Re-record voice note
  const handleReRecordVoice = async () => {
    handleDeleteVoiceNote();
    await handleStartRecording();
  };

  // Seek preview audio playback
  const handleVoicePreviewSeek = (sec) => {
    setPreviewCurrentTime(sec);
    audioService.seek(sec);
  };

  const handleToggleTts = () => {
    if (isSpeakingDescription) {
      stopSpeaking();
      setIsSpeakingDescription(false);
    } else {
      if (!description.trim()) return;
      setIsSpeakingDescription(true);
      speakText(description, {
        onEnd: () => setIsSpeakingDescription(false),
        onError: () => setIsSpeakingDescription(false),
      });
    }
  };

  const handleToggleVoicePreview = () => {
    if (isPlayingVoicePreview) {
      const isRealFile = isPlayableAudioUri(recordedVoiceUri);
      if (isRealFile) {
        audioService.pause();
      } else {
        stopSpeaking();
      }
      setIsPlayingVoicePreview(false);
    } else {
      setIsPlayingVoicePreview(true);
      if (isPlayableAudioUri(recordedVoiceUri)) {
        audioService.play(recordedVoiceUri, {
          fallbackDuration: voiceDuration || previewDuration || 8,
          onProgress: (cur, dur) => {
            setPreviewCurrentTime(cur);
            if (Number.isFinite(dur) && dur > 0) setPreviewDuration(dur);
          },
          onEnded: () => {
            setIsPlayingVoicePreview(false);
            setPreviewCurrentTime(0);
          },
          onError: () => {
            setIsPlayingVoicePreview(false);
            setPreviewCurrentTime(0);
          },
        });
      } else {
        const textToPlay = voiceTranscription.trim() || t('publishRequest.voiceAttached');
        const estDuration = Math.max(4, Math.round(textToPlay.length / 8));
        setPreviewDuration(estDuration);
        speakText(textToPlay, {
          onEnd: () => {
            setIsPlayingVoicePreview(false);
            setPreviewCurrentTime(0);
          },
          onError: () => {
            setIsPlayingVoicePreview(false);
            setPreviewCurrentTime(0);
          },
        });
      }
    }
  };

  // Timer simulation for TTS fallback waveform progress
  useEffect(() => {
    let timer;
    const isRealFile = isPlayableAudioUri(recordedVoiceUri);
    if (isPlayingVoicePreview && !isRealFile) {
      timer = setInterval(() => {
        setPreviewCurrentTime((prev) => {
          const maxDur = previewDuration || voiceDuration || 6;
          if (prev >= maxDur) {
            clearInterval(timer);
            return maxDur;
          }
          return prev + 0.5;
        });
      }, 500);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isPlayingVoicePreview, recordedVoiceUri, previewDuration, voiceDuration]);

  const handleAddPhoto = async () => {
    if (attachedPhotos.length >= 5) return;
    setIsCompressing(true);

    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.multiple = true;
      input.onchange = async (e) => {
        const files = Array.from(e.target.files || []);
        if (files.length > 0) {
          const newCompressed = [];
          for (const file of files) {
            if (attachedPhotos.length + newCompressed.length >= 5) break;
            const reader = new FileReader();
            const dataUri = await new Promise((res) => {
              reader.onload = () => res(reader.result);
              reader.readAsDataURL(file);
            });
            const compressed = await compressImage(dataUri, 1280, 0.72);
            newCompressed.push(compressed);
          }
          setAttachedPhotos((prev) => [...prev, ...newCompressed]);
        }
        setIsCompressing(false);
      };
      input.click();
    } else {
      setIsCompressing(false);
    }
  };

  const handleRemovePhoto = (indexToRemove) => {
    setAttachedPhotos((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const resolveAddressFromCoords = async (latVal, lngVal, fallbackToDefault = false) => {
    const reqId = ++geocodeRequestIdRef.current;
    setIsResolvingAddress(true);
    try {
      const rev = await geocodingService.reverseGeocode(latVal, lngVal, locale);
      if (reqId !== geocodeRequestIdRef.current) return;
      if (rev) {
        setAddressName(rev);
      } else if (fallbackToDefault) {
        setAddressName(t('defaultAddress'));
      }
    } catch (_) {
      if (reqId === geocodeRequestIdRef.current && fallbackToDefault) {
        setAddressName(t('defaultAddress'));
      }
    } finally {
      if (reqId === geocodeRequestIdRef.current) {
        setIsResolvingAddress(false);
      }
    }
  };

  const applyResolvedCoords = async (latVal, lngVal, shouldFly = true) => {
    const nextCoords = [latVal, lngVal];
    setMyGpsLocation(nextCoords);
    setCoordinates(nextCoords);
    setGpsVerified(true);
    setIsLocatingGps(false);
    if (shouldFly) {
      setFlyToLocation({ lat: latVal, lng: lngVal, zoom: 16, _ts: Date.now() });
    }
    await resolveAddressFromCoords(latVal, lngVal, true);
  };

  const handleUseCurrentGps = async () => {
    hasManualPinRef.current = false;
    setIsLocatingGps(true);
    const fallbackLat = Array.isArray(myGpsLocation) ? myGpsLocation[0] : initialLocation[0];
    const fallbackLng = Array.isArray(myGpsLocation) ? myGpsLocation[1] : initialLocation[1];

    if (Platform.OS !== 'web') {
      try {
        const Location = require('expo-location');
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          try {
            const last = await Location.getLastKnownPositionAsync({ maxAge: 180000 });
            if (last?.coords) {
              applyResolvedCoords(last.coords.latitude, last.coords.longitude, true);
            }
          } catch (_) {}

          const current = await Promise.race([
            Location.getCurrentPositionAsync({
              accuracy: Location.Accuracy.High,
              mayShowUserSettingsDialog: true,
            }),
            new Promise((_, reject) => setTimeout(() => reject(new Error('gps_timeout')), 7000)),
          ]).catch(() => null);

          if (current?.coords) {
            await applyResolvedCoords(current.coords.latitude, current.coords.longitude, true);
            return;
          }
        }
      } catch (_) {}
      await applyResolvedCoords(fallbackLat, fallbackLng, true);
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (pos?.coords) {
            applyResolvedCoords(pos.coords.latitude, pos.coords.longitude, true);
          } else {
            applyResolvedCoords(fallbackLat, fallbackLng, true);
          }
        },
        () => applyResolvedCoords(fallbackLat, fallbackLng, true),
        { enableHighAccuracy: true, timeout: 4500 }
      );
    } else {
      applyResolvedCoords(fallbackLat, fallbackLng, true);
    }
  };

  const handleMapCenterChange = (nextCoords) => {
    if (!Array.isArray(nextCoords) || nextCoords.length !== 2) return;
    const [nextLat, nextLng] = nextCoords;
    if (
      Math.abs(nextLat - coordinates[0]) < 0.000015 &&
      Math.abs(nextLng - coordinates[1]) < 0.000015
    ) {
      return;
    }
    if (calcDistanceMeters(nextCoords, myGpsLocation) > 25) {
      hasManualPinRef.current = true;
    }
    setCoordinates(nextCoords);
    if (reverseGeocodeTimerRef.current) {
      clearTimeout(reverseGeocodeTimerRef.current);
    }
    reverseGeocodeTimerRef.current = setTimeout(() => {
      resolveAddressFromCoords(nextLat, nextLng, false);
    }, 400);
  };

  // Auto-point map & arrow toward user's live GPS when entering Step 2
  useEffect(() => {
    if (!visible || step !== 2) return undefined;
    let mounted = true;
    if (!hasManualPinRef.current) {
      handleUseCurrentGps();
    }
    let watchId = null;
    let nativeWatchSub = null;

    const handleLiveFix = (lat, lng) => {
      if (!mounted || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
      const livePt = [lat, lng];
      setMyGpsLocation(livePt);
      setGpsVerified(true);
      if (!hasManualPinRef.current) {
        const movedMeters = calcDistanceMeters(livePt, coordinates);
        setCoordinates(livePt);
        setFlyToLocation({ lat: livePt[0], lng: livePt[1], zoom: 16, _ts: Date.now() });
        if (movedMeters > 15) {
          resolveAddressFromCoords(livePt[0], livePt[1], false);
        }
      }
    };

    if (Platform.OS !== 'web') {
      (async () => {
        try {
          const Location = require('expo-location');
          const { status } = await Location.requestForegroundPermissionsAsync();
          if (status === 'granted' && mounted) {
            nativeWatchSub = await Location.watchPositionAsync(
              {
                accuracy: Location.Accuracy.High,
                timeInterval: 3500,
                distanceInterval: 8,
              },
              (pos) => {
                if (pos?.coords) handleLiveFix(pos.coords.latitude, pos.coords.longitude);
              }
            );
          }
        } catch (_) {}
      })();
    } else if (typeof navigator !== 'undefined' && navigator.geolocation && navigator.geolocation.watchPosition) {
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          if (pos?.coords) handleLiveFix(pos.coords.latitude, pos.coords.longitude);
        },
        () => {},
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 8000 }
      );
    }

    return () => {
      mounted = false;
      if (watchId !== null && typeof navigator !== 'undefined' && navigator.geolocation?.clearWatch) {
        navigator.geolocation.clearWatch(watchId);
      }
      if (nativeWatchSub && typeof nativeWatchSub.remove === 'function') {
        try {
          nativeWatchSub.remove();
        } catch (_) {}
      }
      if (reverseGeocodeTimerRef.current) {
        clearTimeout(reverseGeocodeTimerRef.current);
      }
    };
  }, [visible, step]);

  const { distanceToMeMeters, isCenteredOnMe, arrowRotationDeg } = useMemo(() => {
    const dist = calcDistanceMeters(coordinates, myGpsLocation);
    const centered = dist <= 25;
    const bearing = calcBearingToTargetDeg(coordinates, myGpsLocation);
    return {
      distanceToMeMeters: dist,
      isCenteredOnMe: centered,
      arrowRotationDeg: centered ? 0 : Math.round(bearing - 45),
    };
  }, [coordinates, myGpsLocation]);

  const handleSmartAnalyze = () => {
    const combined = `${title} ${description}`.trim();
    if (!combined) {
      setErrorMessage(t('publishRequest.titleRequired'));
      return;
    }
    setErrorMessage('');
    const result = analyzeServiceRequest(combined, locale);
    if (result.category) setCategory(result.category);
    if (!title.trim() && result.suggestedTitle) setTitle(result.suggestedTitle);
    if (result.urgency) setUrgency(result.urgency);
    if (result.budgetMin) setBudgetMin(String(result.budgetMin));
    if (result.budgetMax) setBudgetMax(String(result.budgetMax));
    setSmartAnalyzeFeedback(
      `${t('assistant.smartAnalyzeApplied')} · ${result.safetyTip}`
    );
  };

  const handleNextStep = () => {
    setErrorMessage('');
    if (step === 1) {
      if (!title.trim()) {
        setErrorMessage(t('publishRequest.titleRequired'));
        return;
      }
      if (!description.trim() && !hasVoiceNote) {
        setErrorMessage(t('publishRequest.descOrVoiceRequired'));
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (!addressName.trim()) {
        setErrorMessage(t('publishRequest.addressRequired'));
        return;
      }
      setStep(3);
    }
  };

  const handlePrevStep = () => {
    setErrorMessage('');
    if (step > 1) {
      setStep(step - 1);
    }
  };

  const handleSubmit = async () => {
    setErrorMessage('');
    if (!requesterPhone.trim()) {
      setErrorMessage(t('publishRequest.phoneRequired'));
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || (hasVoiceNote ? t('publishRequest.voiceAttached') : ''),
        category: getCategoryEntry(category).backendCategory,
        subService,
        urgency,
        lat: coordinates[0],
        lng: coordinates[1],
        addressName: addressName.trim() || t('defaultAddress'),
        budgetMin: Number(budgetMin) || 100,
        budgetMax: Number(budgetMax) || 250,
        requesterName: requesterName.trim() || 'طالب مساعدة',
        requesterPhone: requesterPhone.trim(),
        requesterId: String(user?._id || user?.id || ''),
        requesterAvatar: user?.avatar || '',
        allowRoutePreviewBeforeOffer: allowRoutePreview,
        voiceNote: recordedVoiceUri
          ? {
              audioUri: recordedVoiceUri,
              duration: voiceDuration,
              transcription: voiceTranscription.trim(),
            }
          : (hasVoiceNote
              ? { duration: voiceDuration, transcription: voiceTranscription.trim() }
              : null),
        voiceTranscription: voiceTranscription.trim(),
        images: attachedPhotos,
      };

      const result = await requestService.createRequest(payload);
      const createdItem = (result && (result._id || result.id))
        ? result
        : (result?.data || {
            _id: 'req-' + Date.now(),
            ...payload,
            status: 'open',
          });

      if (onRequestCreated) {
        onRequestCreated(createdItem);
      }
      handleClose();
    } catch (err) {
      setErrorMessage(t('publishRequest.publishError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (typeof onClose === 'function') {
      onClose();
    }
    try {
      audioService.stop();
    } catch (_) {}
    try {
      audioService.cancelRecording();
    } catch (_) {}
    try {
      stopSpeaking();
    } catch (_) {}
    try {
      if (recognitionInstance && typeof recognitionInstance.stop === 'function') {
        recognitionInstance.stop();
        setRecognitionInstance(null);
      }
    } catch (_) {}
    setStep(1);
    setErrorMessage('');
    setSmartAnalyzeFeedback('');
    setSubService('');
    setTitle('');
    setDescription('');
    setHasVoiceNote(false);
    setIsRecording(false);
    setVoiceDuration(0);
    setPreviewCurrentTime(0);
    setPreviewDuration(0);
    setIsPlayingVoicePreview(false);
    setRecordedVoiceUri('');
    setVoiceTranscription('');
    setAttachedPhotos([]);
    hasManualPinRef.current = false;
    setCoordinates(initialLocation);
    setMyGpsLocation(initialLocation);
    setFlyToLocation(null);
    setIsLocatingGps(false);
    setIsResolvingAddress(false);
    setGpsVerified(false);
    setIsSubmitting(false);
  };

  const adjustBudget = (field, delta) => {
    if (field === 'min') {
      const current = Number(budgetMin) || 0;
      const next = Math.max(50, current + delta);
      setBudgetMin(String(next));
    } else {
      const current = Number(budgetMax) || 0;
      const next = Math.max(100, current + delta);
      setBudgetMax(String(next));
    }
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <View style={styles.overlay}>
        {/* Backdrop Pressable */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('orderDetails.closeBtn')}
          style={styles.backdrop}
          onPress={handleClose}
        />

        {/* Modal Card */}
        <View style={styles.modalCard}>
          {/* Top Sheet Drag Indicator */}
          <View style={styles.dragHandle} />

          {/* Header */}
          <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={styles.headerTextWrapper}>
              <Text style={styles.headerTitle}>
                {t('publishRequest.modalTitle')}
              </Text>
              <Text style={styles.headerSubtitle}>
                {t('publishRequest.modalSubtitle')}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('orderDetails.closeBtn')}
              onPress={handleClose}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.closeButtonPressed,
              ]}
            >
              <X size={20} color={colors.textSecondary} strokeWidth={2.4} />
            </Pressable>
          </View>

          {/* Stepper Progress Bar */}
          <View style={styles.stepperContainer}>
            {/* Step 1 */}
            <View style={styles.stepItem}>
              <View
                style={[
                  styles.stepBadge,
                  step >= 1 && styles.stepBadgeActive,
                ]}
              >
                {step > 1 ? (
                  <Check size={14} color={colors.textInverse} strokeWidth={2.6} />
                ) : (
                  <Text
                    style={[
                      styles.stepNumber,
                      step >= 1 && styles.stepNumberActive,
                    ]}
                  >
                    1
                  </Text>
                )}
              </View>
              <Text
                style={[
                  styles.stepLabel,
                  step >= 1 && styles.stepLabelActive,
                ]}
              >
                {t('publishRequest.step1Title')}
              </Text>
            </View>

            {/* Divider 1 */}
            <View
              style={[
                styles.stepLine,
                step > 1 && styles.stepLineActive,
              ]}
            />

            {/* Step 2 */}
            <View style={styles.stepItem}>
              <View
                style={[
                  styles.stepBadge,
                  step >= 2 && styles.stepBadgeActive,
                ]}
              >
                {step > 2 ? (
                  <Check size={14} color={colors.textInverse} strokeWidth={2.6} />
                ) : (
                  <Text
                    style={[
                      styles.stepNumber,
                      step >= 2 && styles.stepNumberActive,
                    ]}
                  >
                    2
                  </Text>
                )}
              </View>
              <Text
                style={[
                  styles.stepLabel,
                  step >= 2 && styles.stepLabelActive,
                ]}
              >
                {t('publishRequest.step2Title')}
              </Text>
            </View>

            {/* Divider 2 */}
            <View
              style={[
                styles.stepLine,
                step > 2 && styles.stepLineActive,
              ]}
            />

            {/* Step 3 */}
            <View style={styles.stepItem}>
              <View
                style={[
                  styles.stepBadge,
                  step >= 3 && styles.stepBadgeActive,
                ]}
              >
                <Text
                  style={[
                    styles.stepNumber,
                    step >= 3 && styles.stepNumberActive,
                  ]}
                >
                  3
                </Text>
              </View>
              <Text
                style={[
                  styles.stepLabel,
                  step >= 3 && styles.stepLabelActive,
                ]}
              >
                {t('publishRequest.step3Title')}
              </Text>
            </View>
          </View>

          {/* Error Feedback Banner */}
          {errorMessage ? (
            <View style={styles.errorBanner}>
              <AlertCircle size={18} color={colors.status.emergency} strokeWidth={2.2} />
              <Text style={styles.errorBannerText}>{errorMessage}</Text>
            </View>
          ) : null}

          {/* Dynamic Step Body */}
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* STEP 1: Details */}
            {step === 1 && (
              <View style={styles.stepBody}>
                {/* Category Picker (4 Main Pillars) */}
                <Text style={styles.sectionHeading}>
                  {t('publishRequest.categoryLabel')}
                </Text>
                <View style={styles.categoryGrid}>
                  {CATEGORIES_DATA.map((catItem) => {
                    const isSelected = category === catItem.id;
                    const IconComponent = catItem.icon;
                    return (
                      <Pressable
                        key={catItem.id}
                        accessibilityRole="button"
                        accessibilityLabel={t(catItem.fullLabelKey || catItem.labelKey)}
                        accessibilityState={{ selected: isSelected }}
                        onPress={() => {
                          setCategory(catItem.id);
                          setSubService('');
                        }}
                        style={({ pressed }) => [
                          styles.categoryCard,
                          isSelected && styles.categoryCardSelected,
                          pressed && styles.pressableActive,
                        ]}
                      >
                        <View
                          style={[
                            styles.categoryIconWrap,
                            isSelected && styles.categoryIconWrapSelected,
                          ]}
                        >
                          <IconComponent
                            size={26}
                            color={isSelected ? colors.brandPurple : colors.textSecondary}
                          />
                        </View>
                        <Text
                          style={[
                            styles.categoryCardLabel,
                            isSelected && styles.categoryCardLabelSelected,
                          ]}
                          numberOfLines={2}
                        >
                          {t(catItem.labelKey)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {/* 6 Sub-Services Picker for Selected Category */}
                <View style={styles.subServicesBlock}>
                  <Text style={styles.inputLabel}>
                    {t('publishRequest.subServiceLabel')}
                  </Text>
                  <View
                    style={[
                      styles.subServicesWrap,
                      { flexDirection: isRTL ? 'row-reverse' : 'row' },
                    ]}
                  >
                    {getSubServicesForCategory(category).map((sub) => {
                      const isSubSelected = subService === sub.id;
                      const subTitle = t(sub.labelKey);
                      const allPresetLabels = getSubServicesForCategory(category).map((s) =>
                        t(s.labelKey)
                      );
                      return (
                        <Pressable
                          key={sub.id}
                          accessibilityRole="button"
                          accessibilityLabel={subTitle}
                          accessibilityState={{ selected: isSubSelected }}
                          onPress={() => {
                            if (isSubSelected) {
                              setSubService('');
                              if (title === subTitle) setTitle('');
                            } else {
                              setSubService(sub.id);
                              if (!title.trim() || allPresetLabels.includes(title.trim())) {
                                setTitle(subTitle);
                              }
                            }
                          }}
                          style={({ pressed }) => [
                            styles.subServicePill,
                            isSubSelected && styles.subServicePillSelected,
                            pressed && styles.pressableActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.subServicePillText,
                              isSubSelected && styles.subServicePillTextSelected,
                            ]}
                          >
                            {subTitle}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Title Input */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>
                    {t('publishRequest.titleLabel')}
                  </Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder={t('publishRequest.titlePlaceholder')}
                    placeholderTextColor={colors.textMuted}
                    value={title}
                    onChangeText={setTitle}
                    maxLength={100}
                    textAlign={isRTL ? 'right' : 'left'}
                  />
                </View>

                {/* Description Textarea with Female TTS Button */}
                <View style={styles.inputGroup}>
                  <View style={styles.labelRow}>
                    <Text style={styles.inputLabel}>
                      {t('publishRequest.descriptionLabel')}
                    </Text>

                    <View style={styles.headerActionsRow}>
                      {description.trim() ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={
                            isSpeakingDescription
                              ? t('publishRequest.ttsStopBtn')
                              : t('publishRequest.ttsListenBtn')
                          }
                          onPress={handleToggleTts}
                          style={({ pressed }) => [
                            styles.ttsHeaderBtn,
                            isSpeakingDescription && styles.ttsHeaderBtnActive,
                            pressed && styles.pressableActive,
                          ]}
                        >
                          {isSpeakingDescription ? (
                            <VolumeX size={15} color={colors.textInverse} strokeWidth={2.4} />
                          ) : (
                            <Volume2 size={15} color={colors.primary} strokeWidth={2.4} />
                          )}
                          <Text
                            style={[
                              styles.ttsHeaderBtnText,
                              isSpeakingDescription && styles.ttsHeaderBtnTextActive,
                            ]}
                          >
                            {isSpeakingDescription
                              ? t('publishRequest.ttsStopBtn')
                              : t('publishRequest.ttsListenBtn')}
                          </Text>
                        </Pressable>
                      ) : null}

                      {hasVoiceNote ? (
                        <View style={styles.optionalBadge}>
                          <Check size={12} color={colors.status.success} strokeWidth={2.4} />
                          <Text style={styles.optionalBadgeText}>
                            {t('publishRequest.voiceOptionalHint')}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>

                  <TextInput
                    style={[styles.textInput, styles.textArea]}
                    placeholder={t('publishRequest.descriptionPlaceholder')}
                    placeholderTextColor={colors.textMuted}
                    value={description}
                    onChangeText={setDescription}
                    multiline
                    numberOfLines={3}
                    textAlign={isRTL ? 'right' : 'left'}
                  />

                  {voiceTranscription ? (
                    <View style={styles.sttBadgeRow}>
                      <Check size={12} color={colors.status.success} strokeWidth={2.4} />
                      <Text style={styles.sttBadgeText}>
                        {t('publishRequest.voiceSttSuccess')}
                      </Text>
                    </View>
                  ) : null}

                  {/* On-Device Smart Auto-Fill Action */}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('assistant.smartAnalyzeBtn')}
                    onPress={handleSmartAnalyze}
                    style={({ pressed }) => [
                      styles.smartAnalyzePill,
                      { flexDirection: isRTL ? 'row-reverse' : 'row' },
                      pressed && styles.pressableActive,
                    ]}
                  >
                    <Cpu size={15} color={colors.primary} strokeWidth={2.2} />
                    <Text style={styles.smartAnalyzePillText}>
                      {t('assistant.smartAnalyzeBtn')}
                    </Text>
                  </Pressable>

                  {smartAnalyzeFeedback ? (
                    <View style={styles.smartFeedbackBox}>
                      <Text style={[styles.smartFeedbackText, { textAlign: isRTL ? 'right' : 'left' }]}>
                        {smartAnalyzeFeedback}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {/* Voice Note Recording & Real-time Waveform Visualizer */}
                <View style={styles.voiceSectionContainer}>
                  {isRecording ? (
                    <VoiceWaveform
                      mode="recording"
                      isRecording={isRecording}
                      recordingDuration={voiceDuration}
                      onStopRecording={handleStopRecording}
                      onCancelRecording={handleCancelRecording}
                    />
                  ) : hasVoiceNote ? (
                    <View style={styles.voiceRecordedWrap}>
                      <VoiceWaveform
                        mode="playback"
                        isPlaying={isPlayingVoicePreview}
                        currentTime={previewCurrentTime}
                        duration={previewDuration || voiceDuration || 6}
                        onTogglePlay={handleToggleVoicePreview}
                        onSeek={handleVoicePreviewSeek}
                        onDelete={handleDeleteVoiceNote}
                        onReRecord={handleReRecordVoice}
                        title={t('publishRequest.voiceAttached')}
                        transcription={voiceTranscription}
                      />
                      {isTranscribingVoice && !voiceTranscription ? (
                        <View style={[styles.sttBadgeRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                          <ActivityIndicator size="small" color={colors.primary} />
                          <Text style={styles.sttBadgeText}>
                            {t('publishRequest.voiceSttConverting')}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('publishRequest.voiceRecordBtn')}
                      onPress={handleStartRecording}
                      style={({ pressed }) => [
                        styles.mediaButton,
                        pressed && styles.pressableActive,
                      ]}
                    >
                      <Mic size={20} color={colors.primary} strokeWidth={2.2} />
                      <Text style={styles.mediaButtonText}>
                        {t('publishRequest.voiceRecordBtn')}
                      </Text>
                    </Pressable>
                  )}
                </View>

                {/* Multi-Photo Attachment with Client-Side Canvas Compression */}
                <View style={styles.mediaRow}>
                  <View style={styles.photosSectionHeader}>
                    <Text style={styles.photosHeaderLabel}>
                      {t('publishRequest.photoAttachLabel')}
                    </Text>
                    {attachedPhotos.length > 0 ? (
                      <View style={styles.compressedPill}>
                        <Check size={11} color={colors.status.success} strokeWidth={2.6} />
                        <Text style={styles.compressedPillText}>
                          {t('publishRequest.photoCompressedBadge')}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {/* Horizontal Scroll of Attached Compressed Photos */}
                  {attachedPhotos.length > 0 ? (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.photosScrollList}
                    >
                      {attachedPhotos.map((photoUri, pIdx) => (
                        <View key={`attached-${pIdx}`} style={styles.photoThumbCard}>
                          <Image
                            source={{ uri: photoUri }}
                            style={styles.photoThumbImg}
                            resizeMode="cover"
                          />
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={t('publishRequest.removePhoto')}
                            onPress={() => handleRemovePhoto(pIdx)}
                            style={styles.photoThumbDelete}
                          >
                            <X size={14} color={colors.textInverse} strokeWidth={2.6} />
                          </Pressable>
                        </View>
                      ))}

                      {attachedPhotos.length < 5 ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t('publishRequest.addMorePhotosBtn')}
                          onPress={handleAddPhoto}
                          style={styles.addPhotoMiniBtn}
                        >
                          <Plus size={20} color={colors.primary} strokeWidth={2.4} />
                        </Pressable>
                      ) : null}
                    </ScrollView>
                  ) : null}

                  {/* Add Photo Button */}
                  {attachedPhotos.length < 5 ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        attachedPhotos.length > 0
                          ? t('publishRequest.addMorePhotosBtn')
                          : t('publishRequest.addPhotoBtn')
                      }
                      onPress={handleAddPhoto}
                      style={({ pressed }) => [
                        styles.mediaButton,
                        attachedPhotos.length > 0 && styles.mediaButtonActive,
                        pressed && styles.pressableActive,
                      ]}
                    >
                      <Camera
                        size={20}
                        color={attachedPhotos.length > 0 ? colors.primary : colors.textSecondary}
                        strokeWidth={2.2}
                      />
                      <Text
                        style={[
                          styles.mediaButtonText,
                          attachedPhotos.length > 0 && styles.mediaButtonTextActive,
                        ]}
                      >
                        {isCompressing
                          ? t('publishRequest.voiceSttConverting')
                          : attachedPhotos.length > 0
                          ? `${t('publishRequest.addMorePhotosBtn')} (${attachedPhotos.length}/5)`
                          : t('publishRequest.addPhotoBtn')}
                      </Text>
                      {isCompressing ? (
                        <ActivityIndicator size="small" color={colors.primary} />
                      ) : (
                        <Plus size={16} color={colors.primary} strokeWidth={2.4} />
                      )}
                    </Pressable>
                  ) : null}
                </View>
              </View>
            )}

            {/* STEP 2: Location */}
            {step === 2 && (
              <View style={styles.stepBody}>
                <Text style={styles.sectionHeading}>
                  {t('publishRequest.locationPinLabel')}
                </Text>

                {/* Interactive Map Preview */}
                <View style={styles.mapContainer}>
                  <RealMapView
                    userLocation={myGpsLocation}
                    flyToLocation={flyToLocation}
                    onCenterChange={handleMapCenterChange}
                    zoom={16}
                    style={styles.realMapStyle}
                    mapLayer="natural"
                  />
                  <View style={styles.mapCenterPinBadge} pointerEvents="none">
                    <MapPin size={28} color={colors.brandPurple} strokeWidth={2.6} />
                  </View>

                  {/* Floating Directional Arrow Button (points toward live "أنا" location & centers on tap) */}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('publishRequest.pointToMyLocation')}
                    onPress={handleUseCurrentGps}
                    style={({ pressed }) => [
                      styles.mapLocateArrowBtn,
                      isRTL ? styles.mapLocateArrowLeft : styles.mapLocateArrowRight,
                      gpsVerified && isCenteredOnMe && styles.mapLocateArrowBtnActive,
                      pressed && styles.pressableActive,
                    ]}
                  >
                    {isLocatingGps ? (
                      <ActivityIndicator size="small" color={colors.brandPurple} />
                    ) : (
                      <Navigation
                        size={20}
                        color={
                          gpsVerified && isCenteredOnMe
                            ? colors.status.success
                            : colors.brandPurple
                        }
                        strokeWidth={2.5}
                        style={{ transform: [{ rotate: `${arrowRotationDeg}deg` }] }}
                      />
                    )}
                  </Pressable>
                </View>

                {/* Quick GPS Trigger */}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('publishRequest.useCurrentGps')}
                  onPress={handleUseCurrentGps}
                  style={({ pressed }) => [
                    styles.gpsButton,
                    gpsVerified && isCenteredOnMe && styles.gpsButtonVerified,
                    pressed && styles.pressableActive,
                  ]}
                >
                  <Navigation
                    size={18}
                    color={
                      gpsVerified && isCenteredOnMe
                        ? colors.status.success
                        : colors.brandPurple
                    }
                    strokeWidth={2.3}
                    style={{ transform: [{ rotate: `${arrowRotationDeg}deg` }] }}
                  />
                  <Text
                    style={[
                      styles.gpsButtonText,
                      gpsVerified && isCenteredOnMe && styles.gpsButtonTextVerified,
                    ]}
                  >
                    {gpsVerified && isCenteredOnMe
                      ? t('publishRequest.gpsDetected')
                      : !isCenteredOnMe && distanceToMeMeters > 25
                        ? t('publishRequest.pointToMyLocation')
                        : t('publishRequest.useCurrentGps')}
                  </Text>
                  {gpsVerified && isCenteredOnMe ? (
                    <Check size={18} color={colors.status.success} strokeWidth={2.4} />
                  ) : null}
                </Pressable>

                {/* Detailed Address Input */}
                <View style={styles.inputGroup}>
                  <View style={styles.addressLabelRow}>
                    <Text style={styles.inputLabel}>
                      {t('publishRequest.addressLabel')}
                    </Text>
                    {isResolvingAddress ? (
                      <View style={styles.addressResolvingBadge}>
                        <ActivityIndicator size="small" color={colors.brandPurple} />
                        <Text style={styles.addressResolvingText}>
                          {t('publishRequest.resolvingAddress')}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <TextInput
                    style={[styles.textInput, styles.addressInput]}
                    placeholder={t('publishRequest.addressPlaceholder')}
                    placeholderTextColor={colors.textMuted}
                    value={addressName}
                    onChangeText={setAddressName}
                    multiline
                    numberOfLines={2}
                    textAlign={isRTL ? 'right' : 'left'}
                  />
                </View>
              </View>
            )}

            {/* STEP 3: Budget & Contact */}
            {step === 3 && (
              <View style={styles.stepBody}>
                {/* Urgency Level */}
                <Text style={styles.sectionHeading}>
                  {t('publishRequest.urgencyLabel')}
                </Text>
                <View style={styles.urgencyRow}>
                  {URGENCY_TIERS.map((tier) => {
                    const isSelected = urgency === tier.id;
                    return (
                      <Pressable
                        key={tier.id}
                        accessibilityRole="button"
                        accessibilityLabel={t(tier.labelKey)}
                        accessibilityState={{ selected: isSelected }}
                        onPress={() => setUrgency(tier.id)}
                        style={({ pressed }) => [
                          styles.urgencyChip,
                          isSelected && styles.urgencyChipSelected,
                          pressed && styles.pressableActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.urgencyChipText,
                            isSelected && styles.urgencyChipTextSelected,
                          ]}
                          numberOfLines={1}
                        >
                          {t(tier.labelKey)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {/* Budget Range Inputs */}
                <Text style={styles.sectionHeading}>
                  {t('publishRequest.budgetTitle')}
                </Text>
                <View style={styles.budgetRow}>
                  {/* Min Budget */}
                  <View style={styles.budgetItem}>
                    <Text style={styles.budgetSubLabel}>
                      {t('publishRequest.minBudget')}
                    </Text>
                    <View style={styles.budgetInputWrap}>
                      <TextInput
                        style={styles.budgetInput}
                        value={budgetMin}
                        onChangeText={setBudgetMin}
                        keyboardType="numeric"
                        textAlign="center"
                      />
                      <Text style={styles.budgetCurrency}>
                        {t('publishRequest.currencyEgp')}
                      </Text>
                    </View>
                    <View style={styles.budgetStepControls}>
                      <Pressable
                        onPress={() => adjustBudget('min', 50)}
                        style={styles.stepPill}
                      >
                        <Text style={styles.stepPillText}>+50</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => adjustBudget('min', -50)}
                        style={styles.stepPill}
                      >
                        <Text style={styles.stepPillText}>-50</Text>
                      </Pressable>
                    </View>
                  </View>

                  {/* Max Budget */}
                  <View style={styles.budgetItem}>
                    <Text style={styles.budgetSubLabel}>
                      {t('publishRequest.maxBudget')}
                    </Text>
                    <View style={styles.budgetInputWrap}>
                      <TextInput
                        style={styles.budgetInput}
                        value={budgetMax}
                        onChangeText={setBudgetMax}
                        keyboardType="numeric"
                        textAlign="center"
                      />
                      <Text style={styles.budgetCurrency}>
                        {t('publishRequest.currencyEgp')}
                      </Text>
                    </View>
                    <View style={styles.budgetStepControls}>
                      <Pressable
                        onPress={() => adjustBudget('max', 50)}
                        style={styles.stepPill}
                      >
                        <Text style={styles.stepPillText}>+50</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => adjustBudget('max', -50)}
                        style={styles.stepPill}
                      >
                        <Text style={styles.stepPillText}>-50</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>

                {/* Requester Name & Phone */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>
                    {t('publishRequest.requesterNameLabel')}
                  </Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder={t('publishRequest.requesterNamePlaceholder')}
                    placeholderTextColor={colors.textMuted}
                    value={requesterName}
                    onChangeText={setRequesterName}
                    textAlign={isRTL ? 'right' : 'left'}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>
                    {t('publishRequest.requesterPhoneLabel')}
                  </Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder={t('publishRequest.requesterPhonePlaceholder')}
                    placeholderTextColor={colors.textMuted}
                    value={requesterPhone}
                    onChangeText={setRequesterPhone}
                    keyboardType="phone-pad"
                    textAlign="left"
                  />
                </View>

                {/* Route Preview Toggle Card */}
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: allowRoutePreview }}
                  onPress={() => setAllowRoutePreview(!allowRoutePreview)}
                  style={styles.toggleCard}
                >
                  <View style={styles.toggleInfo}>
                    <View style={styles.toggleTitleRow}>
                      <Navigation size={16} color={colors.brandPurple} strokeWidth={2.4} />
                      <Text style={styles.toggleTitle}>
                        {t('publishRequest.routePreviewToggle')}
                      </Text>
                    </View>
                    <Text style={styles.toggleHint}>
                      {t('publishRequest.routePreviewHint')}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.switchThumbTrack,
                      allowRoutePreview && styles.switchThumbTrackActive,
                    ]}
                  >
                    <View
                      style={[
                        styles.switchThumbKnob,
                        allowRoutePreview && styles.switchThumbKnobActive,
                      ]}
                    />
                  </View>
                </Pressable>

                {/* Fair Pricing & Security Guarantee */}
                <View style={styles.guaranteeCard}>
                  <ShieldCheck size={22} color={colors.status.success} strokeWidth={2.4} />
                  <View style={styles.guaranteeTextWrap}>
                    <Text style={styles.guaranteeTitle}>
                      {t('publishRequest.pricingAssuranceTitle')}
                    </Text>
                    <Text style={styles.guaranteeDesc}>
                      {t('publishRequest.pricingAssuranceDesc')}
                    </Text>
                  </View>
                </View>
              </View>
            )}
          </ScrollView>

          {/* Modal Footer Controls */}
          <View style={styles.footer}>
            {step > 1 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('publishRequest.btnBack')}
                onPress={handlePrevStep}
                disabled={isSubmitting}
                style={({ pressed }) => [
                  styles.backButton,
                  pressed && styles.pressableActive,
                ]}
              >
                {isRTL ? (
                  <ChevronRight size={18} color={colors.textSecondary} strokeWidth={2.4} />
                ) : (
                  <ChevronLeft size={18} color={colors.textSecondary} strokeWidth={2.4} />
                )}
                <Text style={styles.backButtonText}>
                  {t('publishRequest.btnBack')}
                </Text>
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('profile.cancelBtn') || 'إلغاء'}
                onPress={handleClose}
                style={({ pressed }) => [
                  styles.backButton,
                  pressed && styles.pressableActive,
                ]}
              >
                <X size={16} color={colors.textSecondary} strokeWidth={2.4} />
                <Text style={styles.backButtonText}>
                  {t('profile.cancelBtn') || 'إلغاء'}
                </Text>
              </Pressable>
            )}

            {step < 3 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('publishRequest.btnNext')}
                onPress={handleNextStep}
                style={({ pressed }) => [
                  styles.primaryButton,
                  pressed && styles.primaryButtonPressed,
                ]}
              >
                <Text style={styles.primaryButtonText}>
                  {t('publishRequest.btnNext')}
                </Text>
                {isRTL ? (
                  <ChevronLeft size={18} color={colors.textInverse} strokeWidth={2.4} />
                ) : (
                  <ChevronRight size={18} color={colors.textInverse} strokeWidth={2.4} />
                )}
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('publishRequest.btnSubmit')}
                onPress={handleSubmit}
                disabled={isSubmitting}
                style={({ pressed }) => [
                  styles.primaryButton,
                  styles.publishButton,
                  pressed && styles.primaryButtonPressed,
                  isSubmitting && styles.btnDisabled,
                ]}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color={colors.textInverse} />
                ) : (
                  <>
                    <Check size={18} color={colors.textInverse} strokeWidth={2.6} />
                    <Text style={styles.primaryButtonText}>
                      {t('publishRequest.btnSubmit')}
                    </Text>
                  </>
                )}
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const createStyles = (colors) => StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '92%',
    paddingBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    zIndex: 20,
  },
  dragHandle: {
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
    alignSelf: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceSubtle,
    zIndex: 20,
  },
  headerTextWrapper: {
    flex: 1,
    marginEnd: spacing.sm,
  },
  headerTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    fontWeight: '800',
  },
  headerSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  closeButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    zIndex: 30,
  },
  closeButtonPressed: {
    opacity: 0.7,
    backgroundColor: colors.border,
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    backgroundColor: colors.quoteBg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  stepBadge: {
    width: stepBadgeDim,
    height: stepBadgeDim,
    borderRadius: stepBadgeDim / 2,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  stepBadgeActive: {
    backgroundColor: colors.brandPurple,
    borderColor: colors.brandPurpleDark,
  },
  stepNumber: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '800',
  },
  stepNumberActive: {
    color: colors.textInverse,
  },
  stepLabel: {
    ...typography.caption,
    color: colors.textMuted,
    fontWeight: '700',
  },
  stepLabelActive: {
    color: colors.textPrimary,
  },
  stepLine: {
    flex: 1,
    height: 2,
    backgroundColor: colors.border,
    marginHorizontal: spacing.sm,
  },
  stepLineActive: {
    backgroundColor: colors.brandPurple,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.status.emergencyBg,
    borderWidth: 1,
    borderColor: colors.status.emergencyBorder,
  },
  errorBannerText: {
    ...typography.caption,
    color: colors.status.emergency,
    fontWeight: '700',
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  stepBody: {
    gap: spacing.md,
  },
  sectionHeading: {
    ...typography.subtitle2,
    color: colors.textPrimary,
    fontWeight: '800',
    marginBottom: spacing.xs,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  categoryCard: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
  },
  categoryCardSelected: {
    borderColor: colors.brandPurple,
    backgroundColor: colors.brandPurpleBg,
  },
  categoryIconWrap: {
    width: iconWrapDim,
    height: iconWrapDim,
    borderRadius: iconWrapDim / 2,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryIconWrapSelected: {
    backgroundColor: colors.tagCategoryBg,
  },
  categoryCardLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
    flex: 1,
  },
  categoryCardLabelSelected: {
    color: colors.brandPurpleDark,
    fontWeight: '800',
  },
  subServicesBlock: {
    gap: 6,
  },
  subServicesWrap: {
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  subServicePill: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subServicePillSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  subServicePillText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  subServicePillTextSelected: {
    color: colors.textInverse,
    fontWeight: '800',
  },
  inputGroup: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  ttsHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    minHeight: 32,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  ttsHeaderBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primaryDark,
  },
  ttsHeaderBtnText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.primary,
    fontWeight: '700',
  },
  ttsHeaderBtnTextActive: {
    color: colors.textInverse,
  },
  sttBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: spacing.xs,
  },
  sttBadgeText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.status.success,
    fontWeight: '700',
  },
  voiceActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  voicePreviewBtn: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    borderRadius: spacing.minTouchTarget / 2,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  voiceDeleteBtn: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    borderRadius: spacing.minTouchTarget / 2,
    backgroundColor: colors.status.emergencyBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photosSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  photosHeaderLabel: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  compressedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.full,
    backgroundColor: colors.status.successBg,
    borderWidth: 1,
    borderColor: colors.status.successBorder,
  },
  compressedPillText: {
    ...typography.caption,
    fontSize: 10,
    color: colors.status.success,
    fontWeight: '700',
  },
  photosScrollList: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    marginBottom: spacing.xs,
  },
  photoThumbCard: {
    width: 64,
    height: 64,
    borderRadius: radius.md,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: colors.border,
  },
  photoThumbImg: {
    width: '100%',
    height: '100%',
  },
  photoThumbDelete: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 18,
    height: 18,
    borderRadius: spacing.minTouchTarget / 2,
    backgroundColor: colors.status.emergency,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPhotoMiniBtn: {
    width: 64,
    height: 64,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputLabel: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '800',
  },
  optionalBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.sm,
    backgroundColor: colors.status.successBg,
    borderWidth: 1,
    borderColor: colors.status.successBorder,
  },
  optionalBadgeText: {
    ...typography.overline,
    color: colors.status.success,
    fontWeight: '700',
  },
  textInput: {
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    ...typography.body2,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  addressInput: {
    minHeight: 64,
    textAlignVertical: 'top',
  },
  addressLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  addressResolvingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  addressResolvingText: {
    ...typography.overline,
    color: colors.brandPurple,
    fontWeight: '700',
  },
  voiceSectionContainer: {
    width: '100%',
    marginTop: spacing.xs,
  },
  voiceRecordedWrap: {
    gap: spacing.xs,
  },
  mediaRow: {
    marginTop: spacing.xs,
  },
  mediaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
  },
  mediaButtonActive: {
    borderColor: colors.brandPurpleBorder,
    backgroundColor: colors.brandPurpleBg,
  },
  mediaButtonText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
    flex: 1,
    marginHorizontal: spacing.sm,
  },
  mediaButtonTextActive: {
    color: colors.brandPurpleDark,
    fontWeight: '800',
  },
  mapContainer: {
    height: mapPreviewHeight,
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    position: 'relative',
  },
  realMapStyle: {
    flex: 1,
  },
  mapCenterPinBadge: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -14,
    marginTop: -pinOffset,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapLocateArrowBtn: {
    position: 'absolute',
    bottom: spacing.sm,
    width: locateArrowBtnDim,
    height: locateArrowBtnDim,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.brandPurpleBorder,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.shadowDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 4,
  },
  mapLocateArrowLeft: {
    left: spacing.sm,
  },
  mapLocateArrowRight: {
    right: spacing.sm,
  },
  mapLocateArrowBtnActive: {
    backgroundColor: colors.status.successBg,
    borderColor: colors.status.successBorder,
  },
  gpsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colors.brandPurpleBg,
    borderWidth: 1,
    borderColor: colors.brandPurpleBorder,
    paddingHorizontal: spacing.md,
  },
  gpsButtonVerified: {
    backgroundColor: colors.status.successBg,
    borderColor: colors.status.successBorder,
  },
  gpsButtonText: {
    ...typography.caption,
    color: colors.brandPurpleDark,
    fontWeight: '800',
  },
  gpsButtonTextVerified: {
    color: colors.status.success,
  },
  urgencyRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  urgencyChip: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
  },
  urgencyChipSelected: {
    backgroundColor: colors.brandPurple,
    borderColor: colors.brandPurpleDark,
  },
  urgencyChipText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
    textAlign: 'center',
  },
  urgencyChipTextSelected: {
    color: colors.textInverse,
    fontWeight: '800',
  },
  budgetRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  budgetItem: {
    flex: 1,
    gap: spacing.xs,
  },
  budgetSubLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  budgetInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    minHeight: 48,
  },
  budgetInput: {
    flex: 1,
    color: colors.textPrimary,
    ...typography.h3,
    fontWeight: '800',
    paddingVertical: 0,
  },
  budgetCurrency: {
    ...typography.caption,
    color: colors.textMuted,
    fontWeight: '700',
  },
  budgetStepControls: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: 2,
  },
  stepPill: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.quoteBg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
  },
  stepPillText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  toggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 48,
    gap: spacing.md,
  },
  toggleInfo: {
    flex: 1,
    gap: 4,
  },
  toggleTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  toggleTitle: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '800',
  },
  toggleHint: {
    ...typography.overline,
    color: colors.textSecondary,
    lineHeight: 16,
  },
  switchThumbTrack: {
    width: 44,
    height: switchTrackH,
    borderRadius: switchTrackH / 2,
    backgroundColor: colors.borderStrong,
    justifyContent: 'center',
    padding: 2,
  },
  switchThumbTrackActive: {
    backgroundColor: colors.brandPurple,
  },
  switchThumbKnob: {
    width: switchKnobDim,
    height: switchKnobDim,
    borderRadius: switchKnobDim / 2,
    backgroundColor: colors.surface,
  },
  switchThumbKnobActive: {
    alignSelf: 'flex-end',
  },
  guaranteeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.status.successBg,
    borderWidth: 1,
    borderColor: colors.status.successBorder,
  },
  guaranteeTextWrap: {
    flex: 1,
    gap: 2,
  },
  guaranteeTitle: {
    ...typography.caption,
    color: colors.status.success,
    fontWeight: '800',
  },
  guaranteeDesc: {
    ...typography.overline,
    color: colors.textSecondary,
    lineHeight: 16,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.md,
    zIndex: 30,
  },
  footerPlaceholder: {
    width: 48,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.xs,
  },
  backButtonText: {
    ...typography.button,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  primaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.brandPurple,
    gap: spacing.xs,
  },
  publishButton: {
    backgroundColor: colors.brandPurple,
  },
  primaryButtonPressed: {
    backgroundColor: colors.brandPurpleDark,
  },
  primaryButtonText: {
    ...typography.button,
    color: colors.textInverse,
    fontWeight: '800',
  },
  btnDisabled: {
    opacity: 0.6,
  },
  pressableActive: {
    opacity: 0.8,
  },
  smartAnalyzePill: {
    alignSelf: 'flex-start',
    minHeight: 40,
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    marginTop: spacing.xs,
  },
  smartAnalyzePillText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
    fontSize: 12,
  },
  smartFeedbackBox: {
    backgroundColor: colors.status.successBg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.status.successBorder,
    padding: spacing.sm,
    marginTop: spacing.xs,
  },
  smartFeedbackText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontSize: 11.5,
    lineHeight: 17,
  },
});
