import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { isMissingA2FinalExamBackend } from './a2FinalExam'

/** Clave del examen final de A2 para el revisor o el personal (staff_a2_final_exam_key). Solo lectura. */
export function useA2FinalExamKey({ enabled = true } = {}) {
  const [state, setState] = useState({ done: false, key: null, error: null })
  useEffect(() => {
    if (!enabled) return
    let active = true
    Promise.resolve(supabase.rpc('staff_a2_final_exam_key'))
      .then(({ data, error }) => { if (active) setState({ done: true, key: Array.isArray(data) ? data : null, error: error ?? null }) },
        error => { if (active) setState({ done: true, key: null, error }) })
    return () => { active = false }
  }, [enabled])
  return { ...state, loading: enabled && !state.done, missing: isMissingA2FinalExamBackend(state.error) }
}
