const fs = require('fs');
let code = fs.readFileSync('src/components/VoiceMessenger.tsx', 'utf8');

// Do not reverse data so newest is at the bottom
code = code.replace(
  'setMessages(data.reverse());',
  'setMessages(data);'
);

// Add scroll to bottom
code = code.replace(
  'const timerRef = useRef<any>(null);',
  'const timerRef = useRef<any>(null);\n  const messagesEndRef = useRef<HTMLDivElement>(null);\n\n  const scrollToBottom = () => {\n    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });\n  };\n\n  useEffect(() => {\n    scrollToBottom();\n  }, [messages]);'
);

// Add the div at the end of the list
code = code.replace(
  '              </div>\n            );\n          })\n        )}\n      </div>',
  '              </div>\n            );\n          })\n        )}\n        <div ref={messagesEndRef} />\n      </div>'
);

fs.writeFileSync('src/components/VoiceMessenger.tsx', code);
