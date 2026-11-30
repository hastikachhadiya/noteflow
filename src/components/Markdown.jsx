import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export default function Markdown({ children }) {
  return (
    <div className="md-body">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: (props) => <a {...props} target="_blank" rel="noreferrer noopener" />,
          img: ({ alt, ...props }) => <img {...props} alt={alt || ''} style={{ maxWidth: '100%', borderRadius: '.5rem' }} />,
        }}
      >
        {children || ''}
      </ReactMarkdown>
    </div>
  );
}
