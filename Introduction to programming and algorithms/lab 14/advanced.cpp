// ЛР 14, вариант 11. Владеющий массив строк и правило трёх.
#include <cstddef>
#include <iomanip>
#include <iostream>
#include <limits>
#include <memory>
#include <stdexcept>
#include <string>
#include <utility>

class DynamicStringArray {
    std::string* data = nullptr;
    std::size_t count = 0;

    // Выделяем блок строк. Временный владелец защищает его,
    // если при копировании строки не хватит памяти.
    static std::unique_ptr<std::string[]> buffer(std::size_t n) {
        return n ? std::unique_ptr<std::string[]>(new std::string[n]) : nullptr;
    }

public:
    // Пустой массив не выделяет память.
    DynamicStringArray() { std::cout << "Array()\n"; }

    // Создаём массив из одной строки с отдельным хранилищем.
    explicit DynamicStringArray(const std::string& first) {
        auto next = buffer(1);
        next[0] = first;
        std::cout << "Array(string)\n";
        data = next.release();
        count = 1;
    }

    // Глубокая копия: новые объекты std::string в собственном блоке.
    DynamicStringArray(const DynamicStringArray& src) {
        auto next = buffer(src.count);
        for (std::size_t i = 0; i < src.count; ++i) next[i] = src.data[i];
        std::cout << "Array(copy)\n";
        data = next.release();
        count = src.count;
    }

    // Сначала копируем. Временный объект освободит прежний блок получателя.
    DynamicStringArray& operator=(const DynamicStringArray& src) {
        if (this != &src) {
            DynamicStringArray copy(src);
            std::swap(data, copy.data);
            std::swap(count, copy.count);
        }
        return *this;
    }

    // delete[] уничтожает строки и освобождает весь их общий массив.
    ~DynamicStringArray() {
        std::cout << "~Array(" << count << ")\n";
        delete[] data;
        data = nullptr;
    }

    // Копируем строки до освобождения старого массива.
    void add(const std::string& value) {
        if (count == std::numeric_limits<std::size_t>::max())
            throw std::length_error("Слишком много строк.");
        auto next = buffer(count + 1);
        for (std::size_t i = 0; i < count; ++i) next[i] = data[i];
        next[count] = value;  // value может ссылаться на старый массив.
        delete[] data;
        data = next.release();
        ++count;
    }

    // Индекс проверяется до сдвига, счётчик меняется после него.
    void remove(std::size_t index) {
        if (index >= count) throw std::out_of_range("Индекс вне массива.");
        for (std::size_t i = index + 1; i < count; ++i)
            data[i - 1] = std::move(data[i]);
        --count;
        data[count].clear();  // Блок остаётся у объекта до add или деструктора.
    }

    // Возвращаем ссылку без копирования строки.
    const std::string& get(std::size_t index) const {
        if (index >= count) throw std::out_of_range("Индекс вне массива.");
        return data[index];
    }
    std::size_t size() const { return count; }
};

void print(const DynamicStringArray& a) {
    std::cout << '[';
    for (std::size_t i = 0; i < a.size(); ++i) {
        if (i) std::cout << ", ";
        std::cout << std::quoted(a.get(i));
    }
    std::cout << "]\n";
}

int main() {
    int n, index;
    std::cout << "Число строк: ";
    if (!(std::cin >> n) || n < 0) {
        std::cerr << "Недопустимый размер.\n";
        return 1;
    }
    std::cin.ignore(std::numeric_limits<std::streamsize>::max(), '\n');
    try {
        DynamicStringArray source;
        if (n) std::cout << "Введите строки по одной:\n";
        for (int i = 0; i < n; ++i) {
            std::string line;
            if (!std::getline(std::cin, line))
                throw std::runtime_error("Не хватает строк.");
            source.add(line);
        }
        DynamicStringArray copy(source);
        DynamicStringArray assigned("архив");
        assigned = source;
        std::cout << "Индекс для удаления из копии (с нуля): ";
        if (!(std::cin >> index)) throw std::runtime_error("Ошибка ввода индекса.");
        if (index < 0) throw std::out_of_range("Индекс вне массива.");
        copy.remove(static_cast<std::size_t>(index));
        assigned.add("+");
        std::cout << "Оригинал: "; print(source);
        std::cout << "Копия: "; print(copy);
        std::cout << "Присвоенный массив: "; print(assigned);
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 1;
    }
    return 0;
}
