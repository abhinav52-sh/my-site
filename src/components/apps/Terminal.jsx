import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useOS } from '../../context/OSContext';
import { THEMES } from '../../data/themes';

// Static virtual file system shown by the terminal
const virtualFS = {
  root: {
    'about': { type: 'app', appId: 'about' },
    'contact': { type: 'app', appId: 'contact' },
    'projects': { type: 'dir', appId: 'projects' },
    'system-monitor': { type: 'app', appId: 'skills' },
    'terminal': { type: 'app', appId: 'terminal' },
    'settings': { type: 'app', appId: 'settings' },
    'documents': { type: 'dir', appId: 'projects' },
    'games': { type: 'dir', appId: 'games' },
  },
  games: {
    'snake': { type: 'app', appId: 'game_snake' },
    '2048': { type: 'app', appId: 'game_2048' },
    'tictactoe': { type: 'app', appId: 'game_tictactoe' },
    'maze': { type: 'app', appId: 'game_maze' },
    'tetris': { type: 'app', appId: 'game_tetris' },
  },
  projects: {
    'smart-helmet': { type: 'file', appId: 'proj_helmet' },
    'discount-mate': { type: 'file', appId: 'proj_capstone' },
    'patrolling-robot': { type: 'file', appId: 'proj_robot' },
    'dev-deakin': { type: 'file', appId: 'proj_dev' },
    'apt-detection': { type: 'file', appId: 'proj_apt' },
  },
  documents: {
    'resume.pdf': { type: 'file', action: () => window.open('/resume.pdf', '_blank', 'noopener,noreferrer') },
    'notes.txt': { type: 'file', content: "TODO: Update portfolio..." },
  }
};

const commands = ['help', 'ls', 'whoami', 'neofetch', 'clear', 'cd', 'theme', 'resume', 'date', 'echo', 'history', 'cowsay', 'snake', '2048', 'tictactoe', 'maze', 'tetris', 'exit'];

const getDirContent = (pathArray) => {
  if (pathArray.length === 0) return virtualFS.root;
  return virtualFS[pathArray[0]] || null;
};

const Terminal = ({ initialInput }) => {
  const { openApp, closeApp, updateOSTheme } = useOS();
  const [history, setHistory] = useState([
    { type: 'output', text: "Welcome to AbhinavOS v6.0 'Aurora'\nType 'help' to see available commands or 'ls' to list apps." }
  ]);
  const [input, setInput] = useState(initialInput || "");
  const [commandHistory, setCommandHistory] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [currentPath, setCurrentPath] = useState([]); // [] = root, ['projects'] = projects dir

  // Autocomplete State
  const [activeSuggestions, setActiveSuggestions] = useState([]);
  const [suggestionIndex, setSuggestionIndex] = useState(-1);
  const [menuAbove, setMenuAbove] = useState(false); // Track if menu should appear above
  const suggestionRefs = useRef([]);

  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const terminalRef = useRef(null); // Reference to terminal container

  const getPrompt = useCallback(() => {
    const pathStr = currentPath.length === 0 ? '~' : `~/${currentPath.join('/')}`;
    return `abhinav@system:${pathStr}$`;
  }, [currentPath]);

  const resolvePath = (pathStr) => {
    if (!pathStr || pathStr === '.') return currentPath;
    if (pathStr === '~') return [];
    if (pathStr === '..') return currentPath.slice(0, -1);

    // Handle simple relative paths for now (1 level deep)
    const target = pathStr.endsWith('/') ? pathStr.slice(0, -1) : pathStr;

    // Check if it's a valid directory in current path
    const currentDir = getDirContent(currentPath);
    if (currentDir && currentDir[target] && currentDir[target].type === 'dir') {
      return [...currentPath, target];
    }

    // Check if it's a valid directory in root (absolute-ish)
    if (virtualFS.root[target] && virtualFS.root[target].type === 'dir') {
      return [target];
    }

    return null;
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history]); // Only scroll on history changes, not when suggestions appear

  // Detect if menu should appear above or below based on available space
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0, above: false });

  useEffect(() => {
    if (activeSuggestions.length > 0 && inputRef.current && terminalRef.current) {
      const inputRect = inputRef.current.getBoundingClientRect();
      const terminalRect = terminalRef.current.getBoundingClientRect();
      const spaceBelow = terminalRect.bottom - inputRect.bottom;

      // Calculate position relative to terminal container
      const inputTop = inputRect.top - terminalRect.top;
      const inputBottom = inputRect.bottom - terminalRect.top;

      // Calculate text width to position menu after the typed text
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      if (context) {
        context.font = '14px monospace'; // Match terminal font
        const promptText = getPrompt() + ' ';
        const textWidth = context.measureText(promptText + input).width;
        const leftPosition = Math.max(10, textWidth + 10); // At least 10px from left

        // If less than 200px space below, show above
        const shouldShowAbove = spaceBelow < 200;

        setMenuAbove(shouldShowAbove);
        setMenuPosition({
          top: shouldShowAbove ? inputTop - 10 : inputBottom + 5,
          left: leftPosition,
          above: shouldShowAbove
        });
      }
    }
  }, [activeSuggestions, input, getPrompt]);

  // Scroll selected suggestion into view
  useEffect(() => {
    if (suggestionIndex >= 0 && suggestionRefs.current[suggestionIndex]) {
      suggestionRefs.current[suggestionIndex].scrollIntoView({
        behavior: 'smooth',
        block: 'nearest'
      });
    }
  }, [suggestionIndex]);

  // Ghost text — pure derivation from input + path (only when no menu is open)
  const ghostSuggestion = useMemo(() => {
    if (!input || activeSuggestions.length > 0) return "";
    const lowerInput = input.toLowerCase();
    const currentDir = getDirContent(currentPath);
    const currentItems = currentDir ? Object.keys(currentDir) : [];

    if (lowerInput.startsWith('cd ')) {
      const query = lowerInput.slice(3);
      const dirs = currentItems.filter(k => currentDir[k].type === 'dir');
      const match = dirs.find(d => d.startsWith(query));
      if (match && match !== query) return match.slice(query.length);
    } else if (lowerInput.startsWith('ls ')) {
      const query = lowerInput.slice(3);
      const match = currentItems.find(item => item.startsWith(query));
      if (match && match !== query) return match.slice(query.length);
    } else if (!lowerInput.includes(' ')) {
      const match = [...commands, ...currentItems].find(item => item.startsWith(lowerInput));
      if (match && match !== lowerInput) return match.slice(lowerInput.length);
    }
    return "";
  }, [input, currentPath, activeSuggestions]);

  const executeCommand = (cmdLine) => {
    const newHistory = [...history, { type: 'input', text: cmdLine, prompt: getPrompt() }];

    if (cmdLine) {
      setCommandHistory(prev => [...prev, cmdLine]);
      setHistoryIndex(-1);
    }

    const parts = cmdLine.split(' ');
    const cmd = parts[0].toLowerCase();
    const args = parts.slice(1).join(' ');

    let response = "";
    const currentDir = getDirContent(currentPath);

    if (cmd === 'help') {
      response = "Available commands:\n  ls [dir]      - List contents\n  cd [dir]      - Change directory\n  clear         - Clear terminal\n  whoami        - Display user info\n  neofetch      - System info (try it!)\n  theme [name]  - Change OS theme\n  resume        - Open my resume (PDF)\n  date          - Show current date/time\n  echo [text]   - Print text\n  history       - Show command history\n  cowsay [text] - A cow says things\n  exit          - Close terminal\n  [name]        - Run app or open file\n\nGames:\n  snake         - Play Snake\n  2048          - Play 2048 puzzle\n  tictactoe     - Play Tic-Tac-Toe\n  maze          - Play Maze Runner\n  tetris        - Play Tetris\n\nTip: Use Tab for auto-completion, ↑↓ for command history.\nPsst... there might be a few hidden commands. ☕";
    }
    else if (cmd === 'neofetch') {
      response = (
        <div style={{ display: 'flex', gap: '20px', alignItems: 'flex-start', padding: '4px 0' }}>
          <pre style={{ margin: 0, color: 'var(--os-theme-accent, #3daee9)', flexShrink: 0, fontSize: '10px', lineHeight: '1.35', userSelect: 'text' }}>{[
            ' ██████╗ ███████╗',
            '██╔══██╗██╔════╝',
            '███████║███████╗ ',
            '██╔══██║╚════██║ ',
            '██║  ██║███████║ ',
            '╚═╝  ╚═╝╚══════╝ ',
          ].join('\n')}</pre>
          <div style={{ fontSize: '12px', lineHeight: '1.75', userSelect: 'text' }}>
            <div style={{ marginBottom: '2px' }}>
              <span style={{ color: 'var(--os-theme-accent, #3daee9)', fontWeight: 700 }}>abhinav</span>
              <span style={{ color: '#444' }}>@</span>
              <span style={{ color: 'var(--os-theme-accent, #3daee9)', fontWeight: 700 }}>AbhinavOS</span>
            </div>
            <div style={{ color: '#333', marginBottom: '4px' }}>{'─'.repeat(22)}</div>
            {[
              ['OS',      'AbhinavOS v6.0 Aurora (React + Vite)'],
              ['Host',    'Portfolio · abhinavsharma.cc'],
              ['Shell',   'AbhinavSH 1.0'],
              ['Degree',  'Software Engineering (Hons)'],
              ['WAM',     '74 · Distinction Average'],
              ['Role',    'Research Assistant · IoT Security'],
              ['Research', 'APT detection · ICONIP 2026'],
              ['Stack',   'Python · JS · C++ · C#'],
              ['Skills',  'Security · ML · IoT · Web'],
              ['Status',  'Open to grad / research roles 🟢'],
            ].map(([k, v]) => (
              <div key={k}>
                <span style={{ color: 'var(--os-theme-accent, #3daee9)', display: 'inline-block', minWidth: '52px' }}>{k}:</span>
                <span style={{ color: '#bbb' }}>{v}</span>
              </div>
            ))}
            <div style={{ marginTop: '8px', display: 'flex', gap: '5px' }}>
              {['#1a1a1a','#e74c3c','#2ecc71','#f1c40f','var(--os-theme-accent, #3daee9)','#9b59b6','#bbb','#fff'].map(c => (
                <div key={c} style={{ width: '16px', height: '16px', borderRadius: '4px', background: c, border: '1px solid rgba(255,255,255,0.08)' }} />
              ))}
            </div>
          </div>
        </div>
      );
    }
    else if (cmd === 'ls') {
      let targetDir = currentDir;

      if (args) {
        const resolved = resolvePath(args);
        if (resolved) {
          targetDir = getDirContent(resolved);
        } else {
          response = `ls: cannot access '${args}': No such directory`;
          targetDir = null;
        }
      }

      if (targetDir) {
        const sortedKeys = Object.keys(targetDir).sort((a, b) => {
          const itemA = targetDir[a];
          const itemB = targetDir[b];
          // Directories last
          if (itemA.type !== 'dir' && itemB.type === 'dir') return -1;
          if (itemA.type === 'dir' && itemB.type !== 'dir') return 1;
          // Alphabetical
          return a.localeCompare(b);
        });

        const items = sortedKeys.map(key => {
          const item = targetDir[key];
          return item.type === 'dir' ? `${key}/` : key;
        });
        response = items.length > 0 ? items.join('  ') : "(empty)";
      }
    }
    else if (cmd === 'clear') {
      setHistory([]);
      setInput("");
      setActiveSuggestions([]);
      return;
    }
    else if (cmd === 'exit') {
      closeApp('terminal');
      return;
    }
    else if (cmd === 'cd') {
      if (!args || args === '~') {
        setCurrentPath([]);
      } else {
        const resolved = resolvePath(args);
        if (resolved) {
          setCurrentPath(resolved);
        } else {
          response = `cd: ${args}: No such directory`;
        }
      }
    }
    else if (cmd === 'whoami') {
      response = "Abhinav Sharma - Software Engineer\nFull Stack Developer | AI Enthusiast";
    }
    else if (cmd === 'date') {
      response = new Date().toString();
    }
    else if (cmd === 'echo') {
      response = args || "";
    }
    else if (cmd === 'history') {
      response = commandHistory.length > 0
        ? commandHistory.map((c, i) => `  ${String(i + 1).padStart(3)}  ${c}`).join('\n')
        : "(no history yet)";
    }
    else if (cmd === 'resume') {
      window.open('/resume.pdf', '_blank', 'noopener,noreferrer');
      response = "Opening resume.pdf...";
    }
    else if (cmd === 'cowsay') {
      const msg = args || "Hire Abhinav!";
      const border = '-'.repeat(msg.length + 2);
      response = ` ${border}\n< ${msg} >\n ${border}\n        \\   ^__^\n         \\  (oo)\\_______\n            (__)\\       )\\/\\\n                ||----w |\n                ||     ||`;
    }
    else if (cmd === 'sudo') {
      response = "abhinav is not in the sudoers file.\nThis incident will be reported. 😉";
    }
    else if (cmd === 'coffee' || cmd === 'brew') {
      response = "      ( (\n       ) )\n    ........\n    |      |]\n    \\      /\n     `----'\n\nError 418: I'm a teapot. But here's a virtual coffee anyway. ☕";
    }
    else if (cmd === 'rm') {
      response = args.includes('-rf') ? "Nice try. This OS is read-only for visitors. 🛡️" : `rm: cannot remove '${args}': Permission denied`;
    }
    else if (cmd === 'theme') {
      const themeName = args.trim();
      if (themeName && THEMES[themeName]) {
        updateOSTheme(themeName);
        response = `Theme changed to: ${THEMES[themeName].name}`;
      } else {
        response = 'Available themes: ' + Object.keys(THEMES).join(', ');
      }
    }
    // Game Commands
    else if (cmd === 'snake') {
      openApp('game_snake');
      response = "Launching Snake...";
    }
    else if (cmd === '2048') {
      openApp('game_2048');
      response = "Launching 2048...";
    }
    else if (cmd === 'tictactoe') {
      openApp('game_tictactoe');
      response = "Launching Tic-Tac-Toe...";
    }
    else if (cmd === 'maze') {
      openApp('game_maze');
      response = "Launching Maze Runner...";
    }
    else if (cmd === 'tetris') {
      openApp('game_tetris');
      response = "Launching Tetris...";
    }
    // Direct Execution
    else if (currentDir && currentDir[cmdLine]) {
      const item = currentDir[cmdLine];
      if (item.type === 'app' || item.type === 'file') {
        if (item.appId) {
          openApp(item.appId);
          response = `Opening ${cmdLine}...`;
        } else if (item.action) {
          item.action();
          response = `Executing ${cmdLine}...`;
        } else if (item.content) {
          response = item.content;
        }
      } else if (item.type === 'dir') {
        if (item.appId) {
          openApp(item.appId);
          response = `Opening ${cmdLine} in File Manager...`;
        }
      }
    }
    else if (cmdLine !== "") {
      response = `Command not found: ${cmdLine}`;
    }

    if (response) newHistory.push({ type: 'output', text: response });
    setHistory(newHistory);
    setInput("");
    setActiveSuggestions([]);
  };

  const handleKeyDown = (e) => {
    // 1. Handle Navigation in Suggestions List
    if (activeSuggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSuggestionIndex(prev => (prev + 1) % activeSuggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSuggestionIndex(prev => (prev - 1 + activeSuggestions.length) % activeSuggestions.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        // Enter with nothing highlighted runs the typed command directly —
        // otherwise every fully-typed command would need Enter twice
        if (e.key === 'Enter' && suggestionIndex === -1) {
          executeCommand(input.trim());
          return;
        }
        // If no suggestion is selected, use the first one
        const selectedIndex = suggestionIndex !== -1 ? suggestionIndex : 0;
        const selected = activeSuggestions[selectedIndex];
        // Determine how to append. 
        // Simple logic: replace the last word or the whole query part
        const parts = input.split(' ');
        if (parts.length > 1) {
          // e.g. "cd pro" -> "cd projects/"
          parts.pop();
          const suffix = selected.endsWith('/') ? selected : selected + " ";
          setInput(parts.join(' ') + " " + suffix);
        } else {
          // e.g. "pro" -> "projects/"
          const suffix = selected.endsWith('/') ? selected : selected + " ";
          setInput(suffix);
        }
        setActiveSuggestions([]);
        setSuggestionIndex(-1);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setActiveSuggestions([]);
        setSuggestionIndex(-1);
        return;
      }
    }

    // 2. Normal Terminal Key Handling
    if (e.key === 'Enter') {
      executeCommand(input.trim());
    }
    else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (commandHistory.length > 0) {
        const newIndex = historyIndex === -1 ? commandHistory.length - 1 : Math.max(0, historyIndex - 1);
        setHistoryIndex(newIndex);
        setInput(commandHistory[newIndex]);
      }
    }
    else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex !== -1) {
        const newIndex = historyIndex + 1;
        if (newIndex < commandHistory.length) {
          setHistoryIndex(newIndex);
          setInput(commandHistory[newIndex]);
        } else {
          setHistoryIndex(-1);
          setInput("");
        }
      }
    }
    else if (e.key === 'Tab') {
      e.preventDefault();
      const lowerInput = input.toLowerCase();
      const currentDir = getDirContent(currentPath);
      const currentItems = currentDir ? Object.keys(currentDir) : [];

      // If ghost suggestion exists and no list active, take it
      if (ghostSuggestion && activeSuggestions.length === 0) {
        setInput(input + ghostSuggestion);
        return;
      }

      // Calculate matches for list
      let matches = [];
      let prefix = "";

      if (lowerInput.startsWith('cd ')) {
        prefix = lowerInput.slice(3);
        const dirs = currentItems.filter(k => currentDir[k].type === 'dir');
        matches = dirs.filter(d => d.startsWith(prefix)).map(d => `${d}/`);
      }
      else if (lowerInput.startsWith('ls ')) {
        prefix = lowerInput.slice(3);
        matches = currentItems.filter(i => i.startsWith(prefix)).map(i => currentDir[i].type === 'dir' ? `${i}/` : i);
      }
      else {
        prefix = lowerInput;
        const allPossibilities = [...commands, ...currentItems];
        matches = allPossibilities.filter(item => item.startsWith(prefix)).map(i => {
          // Add slash if it's a dir in current context
          if (currentItems.includes(i) && currentDir[i].type === 'dir') return `${i}/`;
          return i;
        });
      }

      if (matches.length > 1) {
        setActiveSuggestions(matches);
        setSuggestionIndex(0);
      } else if (matches.length === 1) {
        // Auto-complete immediately if only one match
        const completion = matches[0];
        const parts = input.split(' ');
        if (parts.length > 1) {
          parts.pop();
          setInput(parts.join(' ') + " " + completion);
        } else {
          setInput(completion);
        }
      }
    }
  };



  // If in game mode, render game instead of terminal
  // These lines are removed as games are now launched as apps
  // if (gameMode === 'snake') {
  //   return <SnakeGame />;
  // }
  // if (gameMode === '2048') {
  //   return <Game2048 />;
  // }
  // if (gameMode === 'tictactoe') {
  //   return <TicTacToe />;
  // }
  // if (gameMode === 'maze') {
  //   return <MazeGame />;
  // }

  const handleInputChange = (e) => {
    const newValue = e.target.value;
    setInput(newValue);

    // Update suggestions dynamically as user types
    if (newValue.trim()) {
      const lowerInput = newValue.toLowerCase();
      const currentDir = getDirContent(currentPath);
      const currentItems = currentDir ? Object.keys(currentDir) : [];

      let matches = [];

      // Check if it's a command with space (like "cd ")
      if (lowerInput.includes(' ')) {
        const parts = lowerInput.split(' ');
        const cmd = parts[0];
        const query = parts.slice(1).join(' ');

        if (cmd === 'cd') {
          const dirs = currentItems.filter(k => currentDir[k].type === 'dir');
          matches = dirs.filter(d => d.startsWith(query)).map(d => `${d}/`);
        } else if (cmd === 'ls') {
          matches = currentItems.filter(i => i.startsWith(query)).map(i => currentDir[i].type === 'dir' ? `${i}/` : i);
        }
      } else {
        // No space - match commands or items
        const allPossibilities = [...commands, ...currentItems];
        matches = allPossibilities.filter(item => item.startsWith(lowerInput)).map(i => {
          if (currentItems.includes(i) && currentDir[i].type === 'dir') return `${i}/`;
          return i;
        });
      }

      if (matches.length > 0) {
        setActiveSuggestions(matches);
        setSuggestionIndex(-1);
      } else {
        setActiveSuggestions([]);
        setSuggestionIndex(-1);
      }
    } else {
      // Clear suggestions if input is empty
      setActiveSuggestions([]);
      setSuggestionIndex(-1);
    }
  };

  return (
    <div
      className="terminal-window"
      ref={terminalRef}
      onClick={(e) => {
        // Clear suggestions if clicking outside the autocomplete menu
        if (!e.target.closest('.autocomplete-menu')) {
          setActiveSuggestions([]);
          setSuggestionIndex(-1);
        }
        inputRef.current?.focus();
      }}
    >
      <div className="terminal-content">
        {history.map((item, index) => (
          <div key={index} className="terminal-line">
            {item.type === 'input' ? (
              <div className="command-line">
                <span className="prompt">{item.prompt}</span>
                <span className="command-text">{item.text}</span>
              </div>
            ) : (
              <div className="output-line" style={{ whiteSpace: typeof item.text === 'string' ? 'pre-wrap' : 'normal' }}>{item.text}</div>
            )}
          </div>
        ))}

        <div className="input-line">
          <span className="prompt">{getPrompt()}</span>
          <div className="input-wrapper">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              className="terminal-input"
              autoFocus
              spellCheck="false"
              autoComplete="off"
            />
            {/* Ghost Suggestion Overlay */}
            {ghostSuggestion && (
              <div className="ghost-suggestion">
                {input + ghostSuggestion}
              </div>
            )}
          </div>
        </div>
        <div ref={bottomRef} />
      </div>

      {/* Autocomplete Menu */}
      {activeSuggestions.length > 0 && (
        <div
          className={`autocomplete-menu ${menuAbove ? 'menu-above' : 'menu-below'}`}
          style={{
            left: `${menuPosition.left}px`,
            top: `${menuPosition.top}px`,
            bottom: 'auto',
            transform: menuPosition.above ? 'translateY(-100%)' : 'none'
          }}
        >
          {activeSuggestions.map((suggestion, index) => (
            <div
              key={index}
              ref={el => suggestionRefs.current[index] = el}
              className={`suggestion-item ${index === suggestionIndex ? 'active' : ''}`}
              onClick={() => {
                setInput(suggestion);
                setActiveSuggestions([]);
                inputRef.current?.focus();
              }}
            >
              {suggestion}
              {/* Show type hint if available */}
              {virtualFS.root[suggestion] && (
                <span className="type-hint">
                  {virtualFS.root[suggestion].type === 'dir' ? '/' : ''}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Terminal;