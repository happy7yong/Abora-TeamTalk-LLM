import {useEffect, useRef} from "react";
import {LipSyncData, Message} from "../../types/interface";
import {fetchTTS} from "../utils/fetchTTS";
import {getVoiceByType} from "../utils/voiceSelector";
import {setLipSyncState} from "../utils/lipSyncHandler";
import {ChatRole} from "@/app/types/enum";

interface UseMessagePlayerProps {
    messagesToPlay: Message[];
    currentIndex: number;
    agentAData: { voice: string };
    agentBData: { voice: string };
    setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
    setIsSpeakingA: (v: boolean) => void;
    setIsSpeakingB: (v: boolean) => void;
    setLipSyncA: React.Dispatch<React.SetStateAction<LipSyncData | null>>;
    setLipSyncB: React.Dispatch<React.SetStateAction<LipSyncData | null>>;
}

export function useMessagePlayer({
                                     messagesToPlay,
                                     currentIndex,
                                     agentAData,
                                     agentBData,
                                     setMessages,
                                     setIsSpeakingA,
                                     setIsSpeakingB,
                                     setLipSyncA,
                                     setLipSyncB,
                                 }: UseMessagePlayerProps) {
    const queueVersionRef = useRef(0);
    const prefetchCacheRef = useRef<Map<number, Promise<{ json: string; filename: string; segments: { text: string; start: number; end: number }[] }>>>(new Map());

    // 메시지 큐가 바뀌면 기존 프리패치 캐시를 폐기한다.
    useEffect(() => {
        queueVersionRef.current += 1;
        prefetchCacheRef.current.clear();
    }, [messagesToPlay]);

    const prefetchAt = (index: number) => {
        const msg = messagesToPlay[index];
        if (!msg) return;
        if (prefetchCacheRef.current.has(index)) return;

        const voice = getVoiceByType(msg.type, agentAData, agentBData);
        prefetchCacheRef.current.set(index, fetchTTS(msg.message, voice));
    };

    useEffect(() => {
        let isStale = false;
        const queueVersionAtStart = queueVersionRef.current;

        const play = async () => {
            const msg = messagesToPlay[currentIndex];
            if (!msg) return;

            setMessages((prev) => [...prev, msg]);

            if (msg.type === ChatRole.AgentA) setIsSpeakingA(true);
            else if (msg.type === ChatRole.AgentB) setIsSpeakingB(true);

            // 현재 발화 처리 중 다음 발화를 선행 생성한다.
            prefetchAt(currentIndex + 1);

            try {
                if (!prefetchCacheRef.current.has(currentIndex)) {
                    const voice = getVoiceByType(msg.type, agentAData, agentBData);
                    prefetchCacheRef.current.set(currentIndex, fetchTTS(msg.message, voice));
                }

                const ttsResult = prefetchCacheRef.current.get(currentIndex);
                if (!ttsResult) return;

                const { json, filename, segments } = await ttsResult;
                if (isStale || queueVersionRef.current !== queueVersionAtStart) return;

                setLipSyncState(msg.type, json, filename, segments, setLipSyncA, setLipSyncB);
            } catch (error) {
                console.error("TTS fetch error:", error);

                if (msg.type === ChatRole.AgentA) setIsSpeakingA(false);
                else if (msg.type === ChatRole.AgentB) setIsSpeakingB(false);
            } finally {
                // 이미 소비한 항목은 캐시에서 제거해 메모리 사용을 제한한다.
                prefetchCacheRef.current.delete(currentIndex - 1);
            }
        };

        if (currentIndex >= 0) play();

        return () => {
            isStale = true;
        };
    }, [currentIndex, messagesToPlay]);
}
