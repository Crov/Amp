const express = require('express');
const mongoose = require('mongoose');
const cookieParser = require('cookie-parser');
const auth = require('./middleware/auth');
const errorMiddleware = require('./middleware/error');
require('dotenv').config();

const app = express();

async function main() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('MongoDB connected');

        app.listen(process.env.PORT || 3000, '0.0.0.0', () => {
            console.log(`Server is running on port ${process.env.PORT}`);
        });
    } catch (err) {
        console.error('MongoDB connection error: ', err);
        process.exit(1);
    }
}

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser());
app.use(express.static('./public'));

app.set('view engine', 'ejs');
app.set('views', './views');

app.use(auth.populateUser);

app.get('/', (req, res) => {
    return res.locals.currentUser
        ? res.redirect('/home')
        : res.redirect('/register');
});

app.get('/home', auth.authenticateToken, (req, res) => {
    res.render('home');
});

app.use('/', require('./routes/auth.route'));
app.use('/users', require('./routes/user.route'));
app.use('/artists', require('./routes/artist.route'));

app.use(errorMiddleware.notFound);
app.use(errorMiddleware.server);

main();