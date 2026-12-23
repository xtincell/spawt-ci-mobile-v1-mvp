// Story 4.3 — Modal d'inspection de la queue offline.
// Accessible depuis (tabs)/profile.tsx → "Synchronisation des spawts".

import { MotionPressable } from "../motion";
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Text,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";

import { useTheme } from "../theme/ThemeProvider";
import { FullScreenModal } from "./primitives/FullScreenModal";
import { flush, inspect, purge, type QueueEntry } from "../lib/offline-queue";

interface Props {
  visible: boolean;
  onClose: () => void;
}

export function OfflineQueueInspector({ visible, onClose }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [entries, setEntries] = useState<readonly QueueEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const reload = useCallback(async () => {
    try {
      const list = await inspect();
      setEntries(list);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    if (visible) void reload();
  }, [visible, reload]);

  const handleSyncNow = async () => {
    setBusy(true);
    try {
      await flush();
      await reload();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const handlePurge = () => {
    Alert.alert(
      t("offline_queue.purge"),
      t("offline_queue.purge_confirm", { count: entries.length }),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("offline_queue.purge"),
          style: "destructive",
          onPress: async () => {
            try {
              await purge();
              await reload();
            } catch {
              setFailed(true);
            }
          },
        },
      ],
    );
  };

  return (
    <FullScreenModal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={{ flex: 1 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            padding: theme.spacing.lg,
            borderBottomWidth: 1,
            borderBottomColor: theme.colors.border.subtle,
          }}
        >
          <Text
            style={{
              ...theme.typography.preset.h2,
              color: theme.colors.text.primary,
              flex: 1,
            }}
          >
            {t("offline_queue.title")}
          </Text>
          <MotionPressable onPress={onClose} accessibilityRole="button">
            <Text
              style={{
                ...theme.typography.preset.body,
                color: theme.colors.brand.accent,
              }}
            >
              {t("common.cancel")}
            </Text>
          </MotionPressable>
        </View>

        {failed ? (
          <Text accessibilityRole="alert" style={{ ...theme.typography.preset.body,
            color: theme.colors.state.danger, padding: theme.spacing.lg }}>
            {t("offline_queue.error")}
          </Text>
        ) : null}

        {entries.length === 0 && !failed ? (
          <View
            style={{
              flex: 1,
              alignItems: "center",
              justifyContent: "center",
              padding: theme.spacing.lg,
            }}
          >
            <Text
              style={{
                ...theme.typography.preset.body,
                color: theme.colors.text.secondary,
                textAlign: "center",
              }}
            >
              {t("offline_queue.empty")}
            </Text>
          </View>
        ) : (
          <FlatList
            data={entries as QueueEntry[]}
            keyExtractor={(e, i) => `${e.kind}-${i}-${e.enqueued_at}`}
            renderItem={({ item }) => (
              <View
                style={{
                  paddingHorizontal: theme.spacing.lg,
                  paddingVertical: theme.spacing.base,
                  borderBottomWidth: 1,
                  borderBottomColor: theme.colors.border.subtle,
                }}
              >
                <Text
                  style={{
                    ...theme.typography.preset.body,
                    color: theme.colors.text.primary,
                  }}
                >
                  {item.kind === "spawt_insert"
                    ? __DEV__ ? t("offline_queue.row_insert", { place_id: item.row.place_id }) : t("offline_queue.visit")
                    : item.kind === "spawt_update"
                      ? __DEV__ ? t("offline_queue.row_update", { row_id: item.row_id }) : t("offline_queue.change")
                      : t(item.kind === "palais_upsert" ? "offline_queue.preferences" : "offline_queue.row_spawter")}
                </Text>
                <Text
                  style={{
                    ...theme.typography.preset.small,
                    color: theme.colors.text.tertiary,
                  }}
                >
                  {new Date(item.enqueued_at).toLocaleString("fr-FR", {
                    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
                  })}
                  {__DEV__ ? ` · attempts ${item.attempts}` : null}
                </Text>
              </View>
            )}
          />
        )}

        <View
          style={{
            padding: theme.spacing.lg,
            gap: theme.spacing.sm,
            borderTopWidth: 1,
            borderTopColor: theme.colors.border.subtle,
          }}
        >
          <MotionPressable
            onPress={() => {
              void handleSyncNow();
            }}
            accessibilityRole="button"
            accessibilityLabel={t("offline_queue.sync_now")}
            disabled={busy || (entries.length === 0 && !failed)}
            style={({ pressed }) => ({
              backgroundColor: theme.colors.brand.accent,
              paddingVertical: theme.spacing.base,
              borderRadius: theme.radius.lg,
              opacity: busy || (entries.length === 0 && !failed) ? 0.4 : pressed ? 0.85 : 1,
              alignItems: "center",
            })}
          >
            <Text
              style={{
                ...theme.typography.preset.h3,
                color: theme.colors.text.inverse,
              }}
            >
              {t("offline_queue.sync_now")}
            </Text>
          </MotionPressable>
          {entries.length > 0 ? (
            <MotionPressable
              onPress={handlePurge}
              style={({ pressed }) => ({
                paddingVertical: theme.spacing.sm,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Text
                style={{
                  ...theme.typography.preset.small,
                  color: theme.colors.state.danger,
                  textAlign: "center",
                }}
              >
                {t("offline_queue.purge")}
              </Text>
            </MotionPressable>
          ) : null}
        </View>
      </View>
    </FullScreenModal>
  );
}
