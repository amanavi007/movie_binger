export function shouldShowInstallHint(s: { visits: number; dismissed: boolean; standalone: boolean }): boolean {
  return s.visits >= 2 && !s.dismissed && !s.standalone;
}
