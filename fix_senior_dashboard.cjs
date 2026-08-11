const fs = require('fs');
let code = fs.readFileSync('src/components/SeniorDashboard.tsx', 'utf8');

const voiceMessagesButton = `
        {/* Voice Messages Button */}
        <div className="premium-card bg-gradient-to-br from-blue-500 to-indigo-600 border-none shadow-xl flex flex-col items-center justify-center p-6 sm:p-8 cursor-pointer transform transition-all active:scale-95 hover:scale-[1.02]"
             onClick={() => setShowVoiceMessages(true)}>
          <div className="w-16 h-16 sm:w-20 sm:h-20 bg-white/20 rounded-full flex items-center justify-center mb-4 relative">
             <div className="absolute top-0 right-0 w-4 h-4 bg-red-500 rounded-full border-2 border-indigo-600 animate-ping"></div>
             <div className="absolute top-0 right-0 w-4 h-4 bg-red-500 rounded-full border-2 border-indigo-600"></div>
             <MessageCircle className="w-8 h-8 sm:w-10 sm:h-10 text-white" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white text-center">
            {language === 'bn' ? 'ভয়েস মেসেজ' : 'Voice Messages'}
          </h2>
          <p className="text-blue-100 font-bold mt-2 text-sm sm:text-base text-center">
            {language === 'bn' ? 'পরিবারের মেসেজ শুনুন' : 'Family Voice Inbox'}
          </p>
        </div>
`;

code = code.replace(
  "        {/* Card 4: Emergency SOS */}",
  voiceMessagesButton + "\n        {/* Card 4: Emergency SOS */}"
);

fs.writeFileSync('src/components/SeniorDashboard.tsx', code);
