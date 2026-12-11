import { StyleSheet } from 'react-native';

export const JC_COLORS = {
  primary: '#1E3A8A',       // Azul corporativo principal
  primaryDark: '#0F294A',   // Azul marino profundo (headers y barras)
  primaryLight: '#EFF6FF',  // Fondo suave azulado
  accentRed: '#DC2626',     // Rojo corporativo JacketsCorp
  accentRedDark: '#991B1B', // Rojo oscuro para bordes/detalles
  accentRedLight: '#FEE2E2',// Fondo suave rojizo
  success: '#15803D',
  successBg: '#DCFCE7',
  warning: '#D97706',
  warningBg: '#FEF3C7',
  teal: '#0F766E',
  bgApp: '#F1F5F9',         // Fondo general tipo dashboard web
  surface: '#FFFFFF',       // Tarjetas blancas
  surfaceSoft: '#F8FAFC',
  border: '#CBD5E1',
  borderLight: '#E2E8F0',
  textPrimary: '#0F172A',
  textSecondary: '#334155',
  textMuted: '#64748B',
  placeholder: '#94A3B8',
  white: '#FFFFFF',
};

export const JC_SPACING = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
};

export const JC_RADIUS = {
  sm: 6,
  md: 10,
  lg: 14,
  pill: 20,
};

export const jcSharedStyles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: JC_COLORS.bgApp,
    paddingHorizontal: JC_SPACING.md,
    paddingTop: JC_SPACING.xs,
  },
  card: {
    backgroundColor: JC_COLORS.surface,
    borderRadius: JC_RADIUS.md,
    padding: JC_SPACING.md,
    borderWidth: 1,
    borderColor: JC_COLORS.borderLight,
    borderTopWidth: 3,
    borderTopColor: JC_COLORS.primary,
    marginBottom: JC_SPACING.sm,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: JC_COLORS.primaryDark,
    marginBottom: JC_SPACING.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  titleText: {
    fontSize: 15,
    fontWeight: '800',
    color: JC_COLORS.textPrimary,
  },
  metaText: {
    fontSize: 12,
    color: JC_COLORS.textMuted,
    marginTop: 3,
  },
  priceText: {
    fontSize: 15,
    fontWeight: '800',
    color: JC_COLORS.success,
    marginTop: 6,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: JC_COLORS.primaryDark,
    letterSpacing: 0.5,
    marginBottom: 5,
    textTransform: 'uppercase',
  },
  input: {
    backgroundColor: JC_COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: JC_COLORS.border,
    borderRadius: JC_RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: JC_COLORS.textPrimary,
    marginBottom: JC_SPACING.sm,
  },
  primaryBtn: {
    backgroundColor: JC_COLORS.primary,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: JC_RADIUS.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderBottomColor: JC_COLORS.accentRed,
  },
  darkBtn: {
    backgroundColor: JC_COLORS.primaryDark,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: JC_RADIUS.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerBtn: {
    backgroundColor: JC_COLORS.accentRed,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: JC_RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    color: JC_COLORS.white,
    fontWeight: '800',
    fontSize: 13,
  },
  emptyText: {
    textAlign: 'center',
    color: JC_COLORS.textMuted,
    fontSize: 13,
    marginTop: 28,
  },
});