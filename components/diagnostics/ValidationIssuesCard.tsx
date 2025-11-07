import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, Card } from '@components/base';
import { useTheme } from '@contexts';

interface ValidationIssue {
  timestamp: number;
  recipeId?: string;
  reasonCode?: string;
  errors: string[];
}

interface ValidationIssuesCardProps {
  validationIssues: ValidationIssue[];
}

export function ValidationIssuesCard({
  validationIssues,
}: ValidationIssuesCardProps) {
  const { colors } = useTheme();

  return (
    <Card style={{ marginBottom: 20 }}>
      <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
        Recipe Validation Issues
      </Text>
      
      {validationIssues.length === 0 ? (
        <Text size="sm" style={{ color: colors.textSecondary, fontStyle: 'italic' }}>
          No validation issues detected recently
        </Text>
      ) : (
        <>
          <Text size="xs" style={{ color: colors.textSecondary, marginBottom: 12 }}>
            Last {validationIssues.length} recipe(s) with validation warnings:
          </Text>
          {validationIssues.map((issue, idx) => (
            <View 
              key={idx} 
              style={[
                styles.warningBox, 
                { 
                  borderColor: colors.warning, 
                  backgroundColor: `${colors.warning}10`,
                  marginBottom: 8,
                  padding: 10,
                }
              ]}
            >
              <View style={styles.statRow}>
                <Text size="xs" weight="semibold" style={{ color: colors.text }}>
                  {issue.reasonCode || 'validation_failed'}
                </Text>
                <Text size="xs" style={{ color: colors.textTertiary }}>
                  {new Date(issue.timestamp).toLocaleTimeString()}
                </Text>
              </View>
              
              {issue.recipeId && (
                <Text size="xs" style={{ color: colors.textSecondary, marginTop: 4 }}>
                  Recipe: {issue.recipeId.slice(0, 8)}...
                </Text>
              )}
              
              {issue.errors && issue.errors.length > 0 && (
                <Text size="xs" style={{ color: colors.textSecondary, marginTop: 4, fontStyle: 'italic' }}>
                  {issue.errors[0]}
                </Text>
              )}
            </View>
          ))}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  warningBox: {
    borderWidth: 1,
    borderRadius: 8,
  },
});





