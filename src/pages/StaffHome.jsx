import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/auth-context'
import mascot from '../assets/oruga-transparente.png.asset.json'

const mediaOrigin = ''

/** Inicio de docentes y administradores: sus herramientas, sin la pantalla de «Elige cómo empezar» del alumno. */
export default function StaffHome() {
  const { profile, role, signOut } = useAuth()
  const name = profile?.full_name || 'docente'
  const admin = role === 'admin'
  return (
    <div className="dash">
      <section className="dash-hero">
        <div>
          <span className="dash-eyebrow">{admin ? 'Tu espacio de administración' : 'Tu espacio docente'}</span>
          <h1>Hola, {name}</h1>
          <p>Revisa a tus estudiantes, responde sus mensajes y mira las unidades tal como las ve el alumno.</p>
          <div className="dash-actions">
            <Link to="/teacher" className="dash-btn">Ir al panel docente</Link>
          </div>
        </div>
        <div className="dash-mascot"><img src={`${mediaOrigin}${mascot.url}`} alt="" width="443" height="518" /></div>
      </section>
      <div className="dash-grid">
        <Link to="/teacher" className="dash-card">
          <span className="tag">Panel docente</span>
          <h3>Avance de tus estudiantes</h3>
          <p>Unidades, cuestionarios y examen final de cada alumno asignado.</p>
          <span className="go">Abrir el panel →</span>
        </Link>
        <Link to="/teacher/buzon" className="dash-card">
          <span className="tag">Buzón docente</span>
          <h3>Mensajes de los alumnos</h3>
          <p>Dudas y avisos de error. Tu respuesta le llega al alumno en su campana.</p>
          <span className="go">Abrir el buzón →</span>
        </Link>
        <Link to="/revisor" className="dash-card">
          <span className="tag">Modo revisor</span>
          <h3>Las unidades como las ve el alumno</h3>
          <p>Todo abierto y con respuestas a la vista. Nada se guarda.</p>
          <span className="go">Abrir el modo revisor →</span>
        </Link>
        {admin && <Link to="/usuarios" className="dash-card">
          <span className="tag">Administración</span>
          <h3>Usuarios y roles</h3>
          <p>Asigna roles y alumnos, y suspende o reactiva cuentas.</p>
          <span className="go">Abrir usuarios →</span>
        </Link>}
      </div>
      <div className="dash-foot">
        <button type="button" onClick={signOut}>Cerrar sesión</button>
      </div>
    </div>
  )
}
