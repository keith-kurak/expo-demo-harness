import { FieldGroup, Host, ListItem, Text } from "@expo/ui";
import { ObserveErrorBoundary, useObserve } from "expo-observe";
import { useEffect } from "react";
import { Alert, StyleSheet } from "react-native";

import { FormAction } from "@/components/form-action";
import { TaskRow } from "@/components/task-row";
import { BrandColor } from "@/constants/theme";
import { clearCompleted, toggleTodo, useTodos, type Todo } from "@/state/todos";
import { formatDay } from "@/utils/time";

/** A sortable key for the day a task was completed, such as "2026-12-19". */
function dayKey(timestamp: number) {
  // Read the local date parts. Do not parse toLocaleDateString(): its format depends on the device locale.
  const date = new Date(timestamp);
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Completed tasks in one section per day, newest day first. */
function CompletedByDay({ completed }: { completed: Todo[] }) {
  const days = new Map<string, Todo[]>();
  for (const todo of completed) {
    const key = dayKey(todo.completedAt ?? 0);
    days.set(key, [...(days.get(key) ?? []), todo]);
  }
  const sorted = [...days.entries()].sort(([a], [b]) => b.localeCompare(a));

  return (
    <>
      {sorted.map(([key, todos]) => (
        <FieldGroup.Section
          key={key}
          title={formatDay(todos[0].completedAt ?? 0)}
        >
          {todos.map((todo) => (
            <TaskRow key={todo.id} todo={todo} showDate onToggle={toggleTodo} />
          ))}
        </FieldGroup.Section>
      ))}
    </>
  );
}

export default function DoneScreen() {
  const { markInteractive } = useObserve();
  const { completed } = useTodos();

  useEffect(() => {
    markInteractive();
  }, [markInteractive]);

  const clear = () => {
    if (completed.length === 0) return;
    Alert.alert(
      "Clear history?",
      `This removes ${completed.length} completed ${completed.length === 1 ? "task" : "tasks"} for good.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Clear", style: "destructive", onPress: clearCompleted },
      ],
    );
  };

  return (
    <Host style={styles.host} seedColor={BrandColor} useViewportSizeMeasurement>
      <FieldGroup>
        {completed.length === 0 ? (
          <FieldGroup.Section title="Completed">
            <ListItem>
              <Text>Nothing completed yet.</Text>
            </ListItem>
          </FieldGroup.Section>
        ) : (
          <ObserveErrorBoundary
            fallback={
              <FieldGroup.Section title="Completed">
                <ListItem>
                  <Text>Your completed tasks could not be shown.</Text>
                </ListItem>
              </FieldGroup.Section>
            }
          >
            <CompletedByDay completed={completed} />
          </ObserveErrorBoundary>
        )}

        {completed.length > 0 ? (
          <FieldGroup.Section>
            <FormAction label="Clear history" destructive onPress={clear} />
            <FieldGroup.SectionFooter>
              <Text>
                Completed tasks are grouped by day. Uncheck one to move it back
                to To do. Clearing history removes them for good.
              </Text>
            </FieldGroup.SectionFooter>
          </FieldGroup.Section>
        ) : null}
      </FieldGroup>
    </Host>
  );
}

const styles = StyleSheet.create({
  host: {
    flex: 1,
  },
});
