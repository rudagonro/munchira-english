import { Link } from 'react-router-dom'
import { blogArticles, grammarArticles } from './content'

const LATEST = 3

function Column({ id, title, intro, base, articles, allLabel }) {
  return (
    <div className="mp-articles-col">
      <h3 id={id}>{title}</h3>
      <p>{intro}</p>
      <ul aria-labelledby={id}>
        {articles.slice(0, LATEST).map(article => (
          <li key={article.slug}>
            <Link to={`${base}/${article.slug}`}><strong>{article.title}</strong></Link>
            <span className="mp-articles-meta">{article.level} · {article.readingMinutes} min de lectura</span>
            <span>{article.description}</span>
          </li>
        ))}
      </ul>
      <Link className="mp-text-link" to={base}>{allLabel} <span aria-hidden="true">→</span></Link>
    </div>
  )
}

/** Últimos artículos de gramática y del blog en la portada: públicos, sin cuenta, y enlazados desde la página principal. */
export default function HomeArticles() {
  if (!grammarArticles.length && !blogArticles.length) return null
  return (
    <section className="mp-section mp-articles" id="aprende" aria-labelledby="mp-articles-title"><div className="mp-wrap">
      <div className="mp-section-heading">
        <div><p className="mp-eyebrow">03 / Para practicar cada día</p><h2 id="mp-articles-title">Gramática clara.<br />Consejos que sirven.</h2></div>
        <p>Explicaciones cortas con ejemplos y trucos para estudiar inglés. Puedes leerlos sin crear una cuenta.</p>
      </div>
      <div className="mp-articles-grid">
        {grammarArticles.length > 0 && <Column id="mp-grammar-title" title="Gramática en inglés" intro="Las reglas esenciales, explicadas paso a paso y con ejemplos." base="/gramatica" articles={grammarArticles} allLabel="Ver toda la gramática" />}
        {blogArticles.length > 0 && <Column id="mp-blog-title" title="Consejos para aprender" intro="Ideas prácticas para estudiar mejor, perder el miedo a hablar y avanzar cada día." base="/blog" articles={blogArticles} allLabel="Ver todos los artículos" />}
      </div>
    </div></section>
  )
}
