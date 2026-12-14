import { describe, it, expect, beforeEach } from 'vitest';
import { createBlankEditableState, createSolvedState, FACES, isCubeSolved } from '../cubeState';
import { validateCubeState } from '../cubeValidation';
import { useAppStore } from '../../store/useAppStore';
import { CubeSize } from '../../types/cube';

describe('Manual Input & 2-Mode Output Player Store', () => {
  beforeEach(() => {
    useAppStore.getState().setCubeSize(3);
    useAppStore.getState().clearCube();
  });

  it.each([2, 3, 4, 5] as CubeSize[])(
    'strictly caps each color at N^2 stickers (never allows more) on %ix cube',
    (size) => {
      const store = useAppStore.getState();
      store.setCubeSize(size);
      store.clearCube();

      const maxPerColor = size * size;
      const blank = useAppStore.getState().cubeState;
      expect(blank.U.every((c) => c === null)).toBe(true);
      const valBlank = validateCubeState(blank, size);
      expect(valBlank.valid).toBe(false);
      expect(valBlank.errors[0]).toContain('empty');

      // Try painting all cells across all faces with Red -> must stop at exact per-role limits (total maxPerColor)!
      store.setActiveColor('R');
      for (const f of FACES) {
        for (let idx = 0; idx < maxPerColor; idx++) {
          useAppStore.getState().paintSticker(f, idx);
        }
      }

      const stateAfter = useAppStore.getState().cubeState;
      let redCount = 0;
      for (const f of FACES) {
        for (const c of stateAfter[f]) if (c === 'R') redCount++;
      }
      expect(redCount).toBe(maxPerColor);
      expect(useAppStore.getState().inputLimitNotice).not.toBeNull();

      // Specific 3x3 check: max 1 Center, max 4 Edges, max 4 Corners per color!
      if (size === 3) {
        const centersWithR = FACES.filter((f) => stateAfter[f][4] === 'R').length;
        const edgesWithR = FACES.reduce(
          (acc, f) => acc + [1, 3, 5, 7].filter((i) => stateAfter[f][i] === 'R').length,
          0
        );
        const cornersWithR = FACES.reduce(
          (acc, f) => acc + [0, 2, 6, 8].filter((i) => stateAfter[f][i] === 'R').length,
          0
        );
        expect(centersWithR).toBe(1);
        expect(edgesWithR).toBe(4);
        expect(cornersWithR).toBe(4);
      }

      // Eraser (null) clears a Red cell so Red drops to maxPerColor - 1
      useAppStore.getState().setActiveColor(null);
      useAppStore.getState().paintSticker('U', 0);
      expect(useAppStore.getState().cubeState.U[0]).toBeNull();

      // Undo restores Red, Redo clears again
      useAppStore.getState().undo();
      expect(useAppStore.getState().cubeState.U[0]).toBe('R');
      useAppStore.getState().redo();
      expect(useAppStore.getState().cubeState.U[0]).toBeNull();

      // Ensure solved state passes validation
      const solved = createSolvedState(size);
      expect(validateCubeState(solved, size).valid).toBe(true);
      expect(createBlankEditableState(size).U.length).toBe(maxPerColor);
    }
  );

  it('supports Video & Manual output modes with Forward, Backward, Undo, and Redo without wiping solution', async () => {
    const store = useAppStore.getState();
    store.setCubeSize(2);
    store.scrambleCube(['R', 'U', "R'", 'F2']);
    store.generateSolution();

    // Wait for async setTimeout(20) inside generateSolution
    await new Promise((r) => setTimeout(r, 80));

    const afterGen = useAppStore.getState();
    expect(afterGen.solution).not.toBeNull();
    const total = afterGen.solution!.moveCount;
    expect(total).toBeGreaterThan(0);

    // Switch to manual mode (1 click = 1 move)
    afterGen.setOutputMode('manual');
    expect(useAppStore.getState().outputMode).toBe('manual');
    expect(useAppStore.getState().stepIndex).toBe(0);

    // Forward 1 move
    useAppStore.getState().nextStep();
    expect(useAppStore.getState().stepIndex).toBe(1);

    // Forward 2nd move
    useAppStore.getState().nextStep();
    expect(useAppStore.getState().stepIndex).toBe(2);

    // Backward 1 move
    useAppStore.getState().prevStep();
    expect(useAppStore.getState().stepIndex).toBe(1);

    // Output Undo restores stepIndex=2, Redo returns to 1
    useAppStore.getState().stepUndo();
    expect(useAppStore.getState().stepIndex).toBe(2);
    useAppStore.getState().stepRedo();
    expect(useAppStore.getState().stepIndex).toBe(1);

    // Jump to end solves the cube completely
    useAppStore.getState().jumpToStep(total);
    const finalCube = useAppStore.getState().cubeState;
    expect(isCubeSolved(finalCube as ReturnType<typeof createSolvedState>, 2)).toBe(true);
  });
});
